"""Tests for ML service URL allowlisting, API key protection, and Supabase model download."""
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

from fastapi import HTTPException

ML_SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(ML_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_SERVICE_ROOT))

from app.main import verify_ml_api_key
from app.model import DiseasePredictor
from app.utils import download_image


class MLSecurityAndLoaderTests(unittest.TestCase):
    def test_blocks_local_files_and_unlisted_hosts(self):
        with patch.dict(os.environ, {"ML_ALLOWED_IMAGE_HOSTS": "demo.supabase.co"}, clear=False):
            with self.assertRaises(ValueError):
                download_image("file:///etc/passwd")
            with self.assertRaises(ValueError):
                download_image("http://169.254.169.254/latest/meta-data/")
            with self.assertRaises(ValueError):
                download_image("https://evil.example.com/leaf.jpg")

    def test_api_key_verification_enforces_header_when_configured(self):
        with patch.dict(os.environ, {"ML_API_KEY": "secret-123"}, clear=False):
            with self.assertRaises(HTTPException) as ctx:
                verify_ml_api_key(None)
            self.assertEqual(ctx.exception.status_code, 401)

            with self.assertRaises(HTTPException) as ctx_bad:
                verify_ml_api_key("wrong")
            self.assertEqual(ctx_bad.exception.status_code, 401)

            # Matching key succeeds without raising
            verify_ml_api_key("secret-123")

    def test_downloads_model_from_supabase_bucket_when_missing_locally(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            dest = Path(tmpdir) / "best.onnx"
            mock_response = MagicMock()
            mock_response.raise_for_status.return_value = None
            mock_response.iter_content.return_value = [b"fake-onnx-weights"]
            mock_response.__enter__.return_value = mock_response
            mock_response.__exit__.return_value = None

            predictor = DiseasePredictor.__new__(DiseasePredictor)
            env = {
                "SUPABASE_URL": "https://demo.supabase.co",
                "SUPABASE_SERVICE_ROLE_KEY": "svc-key",
                "SUPABASE_MODELS_BUCKET": "agrigani-models",
                "SUPABASE_MODEL_OBJECT": "best.onnx",
            }
            with patch.dict(os.environ, env, clear=False), patch(
                "app.model.requests.get", return_value=mock_response
            ) as get_mock:
                downloaded = predictor._download_remote_model(dest, "best.onnx")

            self.assertEqual(downloaded, dest)
            self.assertEqual(dest.read_bytes(), b"fake-onnx-weights")
            called_url = get_mock.call_args.args[0]
            self.assertEqual(
                called_url,
                "https://demo.supabase.co/storage/v1/object/authenticated/agrigani-models/best.onnx",
            )
            self.assertEqual(get_mock.call_args.kwargs["headers"]["Authorization"], "Bearer svc-key")


if __name__ == "__main__":
    unittest.main()
