"""
Object Storage Service for handling image uploads.
Supports: Local, Supabase, Azure Blob, Cloudflare R2
"""

import logging
import os
import uuid
from pathlib import Path
from urllib.parse import quote, unquote, urlparse

import requests
from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage

logger = logging.getLogger(__name__)


class ObjectStorageService:
    """Handles image uploads and cleanup across configured storage backends."""

    def __init__(self):
        self.storage_type = settings.OBJECT_STORAGE_TYPE
        self.bucket = settings.OBJECT_STORAGE_BUCKET

    def upload_image(self, image_file, folder='diagnoses'):
        """Upload image to object storage and return its accessible URL."""
        ext = Path(image_file.name).suffix or '.jpg'
        filename = f"{folder}/{uuid.uuid4()}{ext}"

        if hasattr(image_file, 'seek'):
            image_file.seek(0)

        if self.storage_type == 'local':
            return self._upload_local(image_file, filename)
        elif self.storage_type == 'supabase':
            return self._upload_supabase(image_file, filename)
        elif self.storage_type == 'azure':
            return self._upload_azure(image_file, filename)
        elif self.storage_type == 'r2':
            return self._upload_r2(image_file, filename)
        return self._upload_local(image_file, filename)

    def _upload_local(self, image_file, filename):
        """Upload to local media storage."""
        path = default_storage.save(filename, ContentFile(image_file.read()))
        url = default_storage.url(path)

        if not url.startswith('http'):
            base_url = os.getenv('BASE_URL', 'http://localhost:8000').rstrip('/')
            url = f"{base_url}{url}"

        return url

    def _upload_supabase(self, image_file, filename):
        """Upload directly to Supabase Storage via its REST API."""
        supabase_url = (settings.OBJECT_STORAGE_URL or '').strip().rstrip('/')
        supabase_key = (settings.OBJECT_STORAGE_KEY or '').strip()

        if not supabase_url or not supabase_key:
            raise ValueError(
                "OBJECT_STORAGE_URL and OBJECT_STORAGE_KEY must be set for Supabase storage."
            )

        encoded_filename = quote(filename, safe='/')
        upload_url = f"{supabase_url}/storage/v1/object/{self.bucket}/{encoded_filename}"
        headers = {
            'Authorization': f"Bearer {supabase_key}",
            'apikey': supabase_key,
            'Content-Type': getattr(image_file, 'content_type', None) or 'application/octet-stream',
            'x-upsert': 'true',
        }

        response = requests.post(
            upload_url,
            headers=headers,
            data=image_file.read(),
            timeout=30,
        )
        response.raise_for_status()

        return f"{supabase_url}/storage/v1/object/public/{self.bucket}/{encoded_filename}"

    def _upload_azure(self, image_file, filename):
        """Upload to Azure Blob Storage (requires azure-storage-blob)."""
        try:
            from azure.storage.blob import BlobServiceClient

            connection_string = settings.OBJECT_STORAGE_URL
            blob_service_client = BlobServiceClient.from_connection_string(connection_string)
            container_client = blob_service_client.get_container_client(self.bucket)
            blob_client = container_client.get_blob_client(filename)
            blob_client.upload_blob(
                image_file.read(),
                content_settings={'content_type': image_file.content_type},
            )
            return blob_client.url
        except ImportError as exc:
            raise RuntimeError("azure-storage-blob package is required for Azure storage") from exc

    def _upload_r2(self, image_file, filename):
        """Upload to Cloudflare R2 (requires boto3)."""
        try:
            import boto3
            from botocore.config import Config

            s3_client = boto3.client(
                's3',
                endpoint_url=settings.OBJECT_STORAGE_URL,
                aws_access_key_id=os.getenv('R2_ACCESS_KEY_ID'),
                aws_secret_access_key=os.getenv('R2_SECRET_ACCESS_KEY'),
                config=Config(signature_version='s3v4'),
            )
            s3_client.upload_fileobj(
                image_file,
                self.bucket,
                filename,
                ExtraArgs={'ContentType': image_file.content_type},
            )
            account_id = os.getenv('R2_ACCOUNT_ID')
            return f"https://{self.bucket}.{account_id}.r2.cloudflarestorage.com/{filename}"
        except ImportError as exc:
            raise RuntimeError("boto3 package is required for R2 storage") from exc

    def delete_image(self, image_url):
        """Best-effort deletion of an uploaded image from local or Supabase storage."""
        if not image_url:
            return False

        try:
            if self.storage_type == 'supabase':
                return self._delete_supabase(image_url)
            if self.storage_type == 'local':
                return self._delete_local(image_url)
        except Exception as exc:
            logger.warning("Failed to delete stored image %s: %s", image_url, exc)
        return False

    def _delete_local(self, image_url):
        parsed = urlparse(image_url)
        media_prefix = settings.MEDIA_URL or '/media/'
        if not parsed.path.startswith(media_prefix):
            return False

        rel_path = unquote(parsed.path[len(media_prefix):]).lstrip('/')
        if not rel_path or '..' in Path(rel_path).parts:
            return False

        if default_storage.exists(rel_path):
            default_storage.delete(rel_path)
            return True
        return False

    def _delete_supabase(self, image_url):
        supabase_url = (settings.OBJECT_STORAGE_URL or '').strip().rstrip('/')
        supabase_key = (settings.OBJECT_STORAGE_KEY or '').strip()
        if not supabase_url or not supabase_key:
            return False

        parsed = urlparse(image_url)
        markers = (
            f"/storage/v1/object/public/{self.bucket}/",
            f"/storage/v1/object/authenticated/{self.bucket}/",
        )
        object_path = None
        for marker in markers:
            if marker in parsed.path:
                object_path = unquote(parsed.path.split(marker, 1)[1]).lstrip('/')
                break

        if not object_path:
            return False

        delete_url = f"{supabase_url}/storage/v1/object/{self.bucket}/{quote(object_path, safe='/')}"
        headers = {
            'Authorization': f"Bearer {supabase_key}",
            'apikey': supabase_key,
        }
        response = requests.delete(delete_url, headers=headers, timeout=15)
        response.raise_for_status()
        return True
