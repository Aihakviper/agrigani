"""
Utility helpers for the AgriGani ML service.
"""

from io import BytesIO
import os
from pathlib import Path
from typing import Set
from urllib.parse import unquote, urlparse

import requests
from PIL import Image

MAX_IMAGE_DOWNLOAD_BYTES = int(os.getenv("ML_MAX_IMAGE_BYTES", str(10 * 1024 * 1024)))


def _allowed_image_hosts() -> Set[str]:
    """Build the allowlist of hostnames the ML service is permitted to fetch images from."""
    raw_hosts = os.getenv("ML_ALLOWED_IMAGE_HOSTS", "").strip()
    hosts = {
        host.strip().lower()
        for host in raw_hosts.split(",")
        if host.strip()
    }

    supabase_url = os.getenv("SUPABASE_URL", "").strip()
    if supabase_url:
        supabase_host = (urlparse(supabase_url).hostname or "").lower()
        if supabase_host:
            hosts.add(supabase_host)

    if not hosts:
        # Local development default when no explicit production allowlist is configured.
        hosts.update({"localhost", "127.0.0.1"})

    return hosts


def _validate_remote_url(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise ValueError("Only http and https image URLs are allowed.")

    hostname = (parsed.hostname or "").lower()
    allowed_hosts = _allowed_image_hosts()
    if not hostname or hostname not in allowed_hosts:
        raise ValueError(f"Image host '{hostname}' is not in the allowed hosts list.")


def download_image(image_url: str, timeout: int = 15) -> Image.Image:
    """Download an image URL from an allowlisted host and return an RGB PIL image."""
    parsed = urlparse(image_url)

    if parsed.scheme in ("", "file"):
        if os.getenv("ML_ALLOW_LOCAL_FILES", "False") == "True":
            return _open_local_image(
                unquote(parsed.path if parsed.scheme == "file" else image_url)
            )
        raise ValueError("Local file paths are not allowed for image_url.")

    _validate_remote_url(image_url)

    try:
        with requests.get(
            image_url,
            timeout=timeout,
            stream=True,
            allow_redirects=False,
        ) as response:
            if response.is_redirect or response.is_permanent_redirect:
                raise ValueError("Redirects are not permitted when downloading images.")

            response.raise_for_status()

            content_type = response.headers.get("content-type", "")
            if content_type and not content_type.lower().startswith("image/"):
                raise ValueError(f"URL did not return an image. Content-Type: {content_type}")

            chunks = []
            total_bytes = 0
            for chunk in response.iter_content(chunk_size=65536):
                if not chunk:
                    continue
                total_bytes += len(chunk)
                if total_bytes > MAX_IMAGE_DOWNLOAD_BYTES:
                    raise ValueError("Downloaded image exceeds maximum allowed size.")
                chunks.append(chunk)

            return Image.open(BytesIO(b"".join(chunks))).convert("RGB")
    except requests.RequestException:
        hostname = (parsed.hostname or "").lower()
        if hostname in ("localhost", "127.0.0.1") and parsed.path.startswith("/media/"):
            parents = Path(__file__).resolve().parents
            if len(parents) > 2:
                media_root = (parents[2] / "media").resolve()
                media_relative_path = unquote(parsed.path.replace("/media/", "", 1))
                media_path = (media_root / media_relative_path).resolve()
                if media_path.is_relative_to(media_root) and media_path.exists():
                    return _open_local_image(media_path)
        raise


def _open_local_image(path) -> Image.Image:
    return Image.open(Path(path)).convert("RGB")
