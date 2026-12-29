"""Tests for crop image validation and out-of-distribution rejection."""
import sys
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

ML_SERVICE_ROOT = Path(__file__).resolve().parents[1]
if str(ML_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(ML_SERVICE_ROOT))

from app.model import DiseasePredictor, UnsupportedImageError


class ImageRejectionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.predictor = DiseasePredictor()

    def test_accepts_real_crop_images_across_supported_crops(self):
        test_root = ML_SERVICE_ROOT.parents[1] / "data" / "yolo" / "test"
        if not test_root.exists():
            self.skipTest("Local dataset not present")
        for cls_name in (
            "Cashew anthracnose",
            "Cassava mosaic",
            "Maize leaf blight",
            "Tomato leaf blight",
        ):
            img_path = sorted((test_root / cls_name).iterdir())[0]
            result = self.predictor.predict(Image.open(img_path))
            self.assertIn("disease_name", result)
            self.assertGreaterEqual(result["confidence"], 0.50)

    def test_rejects_blank_noise_and_non_crop_images(self):
        rng = np.random.default_rng(7)
        cases = [
            ("blank_white", Image.new("RGB", (224, 224), (245, 245, 245))),
            ("noise", Image.fromarray(rng.integers(0, 255, (224, 224, 3), dtype=np.uint8))),
            ("red_object", Image.new("RGB", (224, 224), (190, 30, 30))),
            ("solid_green", Image.new("RGB", (224, 224), (40, 140, 60))),
            ("skin_closeup", Image.new("RGB", (224, 224), (185, 135, 108))),
        ]
        for label, image in cases:
            with self.subTest(label=label):
                with self.assertRaises(UnsupportedImageError):
                    self.predictor.predict(image)


if __name__ == "__main__":
    unittest.main()
