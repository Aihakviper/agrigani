"""
YOLOv8 disease prediction model handler using lightweight ONNX Runtime inference.
"""

import json
import logging
import os
import tempfile
import threading
from pathlib import Path
from typing import Dict, Optional
from urllib.parse import quote

import cv2
import numpy as np
import onnxruntime as ort
import requests
from PIL import Image

logger = logging.getLogger(__name__)


class UnsupportedImageError(ValueError):
    """Raised when an uploaded image fails crop/quality/OOD validation."""


class DiseasePredictor:
    """Runs crop disease prediction using an exported YOLOv8 ONNX classification model."""

    MIN_DIMENSION = 64
    MIN_STD = 12.0
    MIN_LUMA = 15.0
    MAX_LUMA = 248.0
    MIN_SATURATION = 12.0
    MIN_PLANT_FRACTION = 0.08
    MIN_CENTROID_SIMILARITY = 0.60
    MIN_CONFIDENCE = 0.50

    def __init__(self, model_path: str = None, class_names_path: str = None):
        resolved_parents = Path(__file__).resolve().parents
        self.project_root = (
            resolved_parents[3] if len(resolved_parents) > 3 else resolved_parents[-1]
        )
        self.model_path = self._resolve_model_path(model_path)
        self.class_names_path = class_names_path or str(
            self.project_root / "data" / "class_names.txt"
        )
        self.centroids_path = Path(__file__).resolve().parent / "class_centroids.npy"
        self.model: Optional[ort.InferenceSession] = None
        self._input_name: Optional[str] = None
        self.imgsz: int = 224
        self.class_names = []
        self.class_centroids: Optional[np.ndarray] = None
        self._infer_lock = threading.Lock()
        self._face_cascades = self._load_face_cascades()
        self._hog = self._load_people_detector()

        self.treatments = {
            "Cashew anthracnose": {
                "medicine": "Copper-based fungicide",
                "dosage": "Follow product label rate",
                "application_method": "Foliar spray",
                "frequency": "Every 7-10 days during active infection",
                "precautions": "Prune affected parts and avoid spraying during rain",
            },
            "Cashew gumosis": {
                "medicine": "Copper fungicide and sanitation",
                "dosage": "Follow product label rate",
                "application_method": "Clean infected bark and apply protective treatment",
                "frequency": "Monitor weekly",
                "precautions": "Avoid stem injuries and improve drainage",
            },
            "Cashew leaf miner": {
                "medicine": "Recommended systemic insecticide",
                "dosage": "Follow local extension guidance",
                "application_method": "Target affected leaves",
                "frequency": "Repeat only if infestation persists",
                "precautions": "Avoid spraying during flowering where pollinators are active",
            },
            "Cashew red rust": {
                "medicine": "Copper oxychloride",
                "dosage": "Follow product label rate",
                "application_method": "Foliar spray",
                "frequency": "Every 10-14 days",
                "precautions": "Remove severely affected leaves",
            },
            "Cassava bacterial blight": {
                "medicine": "Field sanitation and disease-free cuttings",
                "dosage": "N/A",
                "application_method": "Remove infected plants and avoid contaminated tools",
                "frequency": "Ongoing monitoring",
                "precautions": "Use resistant varieties where available",
            },
            "Cassava brown spot": {
                "medicine": "Mancozeb or copper-based fungicide",
                "dosage": "Follow product label rate",
                "application_method": "Foliar spray",
                "frequency": "Every 10-14 days",
                "precautions": "Improve spacing and remove infected leaves",
            },
            "Cassava green mite": {
                "medicine": "Miticide or biological control",
                "dosage": "Follow product label rate",
                "application_method": "Target underside of leaves",
                "frequency": "As infestation requires",
                "precautions": "Avoid overuse of broad-spectrum insecticides",
            },
            "Cassava mosaic": {
                "medicine": "No chemical cure - management only",
                "dosage": "N/A",
                "application_method": "Remove infected plants and use disease-free cuttings",
                "frequency": "Regular field monitoring",
                "precautions": "Control whiteflies and plant resistant varieties",
            },
            "Maize fall armyworm": {
                "medicine": "Emamectin benzoate or recommended biopesticide",
                "dosage": "Follow product label rate",
                "application_method": "Apply into maize whorl",
                "frequency": "Scout twice weekly and treat early",
                "precautions": "Rotate active ingredients to reduce resistance",
            },
            "Maize grasshoper": {
                "medicine": "Recommended contact insecticide",
                "dosage": "Follow product label rate",
                "application_method": "Foliar spray at early infestation",
                "frequency": "As needed after scouting",
                "precautions": "Protect beneficial insects where possible",
            },
            "Maize leaf beetle": {
                "medicine": "Recommended contact or systemic insecticide",
                "dosage": "Follow product label rate",
                "application_method": "Foliar spray",
                "frequency": "As needed after scouting",
                "precautions": "Treat only when economic damage is visible",
            },
            "Maize leaf blight": {
                "medicine": "Mancozeb Fungicide",
                "dosage": "2.5 kg per hectare",
                "application_method": "Foliar spray",
                "frequency": "Every 7-10 days",
                "precautions": "Avoid spraying during rain and use protective equipment",
            },
            "Maize leaf spot": {
                "medicine": "Azoxystrobin or Mancozeb",
                "dosage": "Follow product label rate",
                "application_method": "Foliar spray",
                "frequency": "Every 10-14 days",
                "precautions": "Improve spacing and rotate crops",
            },
            "Maize streak virus": {
                "medicine": "Vector management and infected plant removal",
                "dosage": "Use recommended insecticide label rate for leafhopper control",
                "application_method": "Remove infected plants and control insect vectors",
                "frequency": "Monitor weekly",
                "precautions": "Use resistant varieties and avoid moving infected plant material",
            },
            "Tomato leaf blight": {
                "medicine": "Chlorothalonil or Mancozeb",
                "dosage": "2 kg per hectare",
                "application_method": "Foliar spray",
                "frequency": "Every 7 days",
                "precautions": "Remove infected leaves and avoid overhead irrigation",
            },
            "Tomato leaf curl": {
                "medicine": "Whitefly control and infected plant removal",
                "dosage": "Follow insecticide label rate",
                "application_method": "Control whitefly vectors and rogue infected plants",
                "frequency": "Monitor weekly",
                "precautions": "Use resistant seedlings where available",
            },
            "Tomato septoria leaf spot": {
                "medicine": "Copper fungicide or Chlorothalonil",
                "dosage": "Follow product label rate",
                "application_method": "Foliar spray",
                "frequency": "Every 7-10 days",
                "precautions": "Remove lower infected leaves and mulch soil",
            },
            "Tomato_verticulium_wilt": {
                "medicine": "No curative chemical treatment",
                "dosage": "N/A",
                "application_method": "Remove infected plants and rotate crops",
                "frequency": "Season-long management",
                "precautions": "Use resistant varieties and avoid planting tomato repeatedly in same soil",
            },
            "Healthy": {
                "medicine": "No treatment needed",
                "dosage": "N/A",
                "application_method": "Continue regular crop care",
                "frequency": "N/A",
                "precautions": "Maintain good agricultural practices",
            },
        }

        self.load_model()
        self.load_class_names()

    def _resolve_model_path(self, model_path: str = None) -> str:
        candidates = []

        if model_path:
            candidates.append(Path(model_path))

        env_path = os.getenv("YOLO_MODEL_PATH")
        if env_path:
            candidates.append(Path(env_path))

        cache_dir = Path(os.getenv("MODEL_CACHE_DIR", Path(tempfile.gettempdir()) / "agrigani"))
        object_name = (
            os.getenv("SUPABASE_MODEL_OBJECT", "best.onnx").strip().lstrip("/")
            or "best.onnx"
        )
        cached_model_path = cache_dir / Path(object_name).name

        candidates.extend([
            self.project_root / "runs" / "classify" / "models" / "yolov8" / "train" / "weights" / "best.onnx",
            self.project_root / "models" / "best.onnx",
            cached_model_path,
        ])

        for candidate in candidates:
            resolved = candidate if candidate.is_absolute() else self.project_root / candidate
            if resolved.exists() and resolved.stat().st_size > 0:
                return str(resolved)

        downloaded = self._download_remote_model(cached_model_path, object_name)
        if downloaded:
            return str(downloaded)

        return str(candidates[0])

    def _download_remote_model(self, destination: Path, object_name: str) -> Optional[Path]:
        """Download ONNX weights from YOLO_MODEL_URL or Supabase Storage if configured."""
        explicit_url = os.getenv("YOLO_MODEL_URL", "").strip()
        supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
        supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        bucket = os.getenv("SUPABASE_MODELS_BUCKET", "agrigani-models").strip()

        headers = {}
        if explicit_url:
            url = explicit_url
        elif supabase_url and bucket:
            encoded_object = quote(object_name, safe="/")
            if supabase_key:
                url = f"{supabase_url}/storage/v1/object/authenticated/{bucket}/{encoded_object}"
                headers = {
                    "Authorization": f"Bearer {supabase_key}",
                    "apikey": supabase_key,
                }
            else:
                url = f"{supabase_url}/storage/v1/object/public/{bucket}/{encoded_object}"
        else:
            return None

        destination.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = destination.with_suffix(destination.suffix + ".tmp")

        try:
            logger.info("Downloading ONNX model from remote storage to %s", destination)
            with requests.get(url, headers=headers, stream=True, timeout=120) as response:
                response.raise_for_status()
                with open(tmp_path, "wb") as handle:
                    for chunk in response.iter_content(chunk_size=1024 * 1024):
                        if chunk:
                            handle.write(chunk)
            os.replace(tmp_path, destination)
            logger.info("Downloaded ONNX model (%d bytes)", destination.stat().st_size)
            return destination
        except Exception as exc:
            logger.error("Failed to download ONNX model: %s", exc)
            if tmp_path.exists():
                tmp_path.unlink(missing_ok=True)
            return None

    def _load_face_cascades(self):
        cascades_dir = Path(getattr(cv2.data, "haarcascades", ""))
        loaded = []
        for filename in (
            "haarcascade_frontalface_default.xml",
            "haarcascade_frontalface_alt2.xml",
        ):
            path = cascades_dir / filename
            if path.exists():
                detector = cv2.CascadeClassifier(str(path))
                if not detector.empty():
                    loaded.append(detector)
        return loaded

    def _load_people_detector(self):
        hog = cv2.HOGDescriptor()
        hog.setSVMDetector(cv2.HOGDescriptor_getDefaultPeopleDetector())
        return hog

    def load_model(self):
        """Load ONNX Runtime session and OOD class centroids."""
        if not os.path.exists(self.model_path):
            logger.error("ONNX model file not found: %s", self.model_path)
            self.model = None
            return

        sess_options = ort.SessionOptions()
        sess_options.intra_op_num_threads = int(os.getenv("ORT_INTRA_OP_NUM_THREADS", "1"))
        sess_options.inter_op_num_threads = 1
        sess_options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL

        self.model = ort.InferenceSession(
            self.model_path,
            sess_options=sess_options,
            providers=["CPUExecutionProvider"],
        )
        self._input_name = self.model.get_inputs()[0].name
        meta = self.model.get_modelmeta().custom_metadata_map or {}
        if meta.get("imgsz"):
            try:
                self.imgsz = int(meta["imgsz"])
            except ValueError:
                self.imgsz = 224

        self._load_centroids()
        logger.info("ONNX model loaded from %s (imgsz=%d)", self.model_path, self.imgsz)

    def _load_centroids(self):
        if self.centroids_path.exists():
            arr = np.load(self.centroids_path)
            if arr.ndim == 2 and arr.shape[0] > 0:
                norms = np.linalg.norm(arr, axis=1, keepdims=True) + 1e-12
                self.class_centroids = (arr / norms).astype(np.float32)
                logger.info("Loaded OOD class centroids from %s", self.centroids_path)

    def load_class_names(self):
        """Load class names from ONNX metadata, class file, or canonical fallback list."""
        if self.model is not None:
            meta = self.model.get_modelmeta().custom_metadata_map or {}
            raw_names = meta.get("class_names")
            if raw_names:
                try:
                    parsed = json.loads(raw_names)
                    if isinstance(parsed, list) and parsed:
                        self.class_names = [str(name) for name in parsed]
                        logger.info("Loaded %s class names from ONNX metadata", len(self.class_names))
                        return
                except ValueError:
                    logger.warning("Could not parse class_names metadata from ONNX model")

        if os.path.exists(self.class_names_path):
            with open(self.class_names_path, "r", encoding="utf-8") as file:
                self.class_names = [
                    line.strip().split("\t", 1)[1] if "\t" in line else line.strip()
                    for line in file
                    if line.strip()
                ]
            logger.info("Loaded %s class names from %s", len(self.class_names), self.class_names_path)
            return

        self.class_names = [
            "Cashew anthracnose", "Cashew gumosis", "Cashew healthy",
            "Cashew leaf miner", "Cashew red rust", "Cassava bacterial blight",
            "Cassava brown spot", "Cassava green mite", "Cassava healthy",
            "Cassava mosaic", "Maize fall armyworm", "Maize grasshoper",
            "Maize healthy", "Maize leaf beetle", "Maize leaf blight",
            "Maize leaf spot", "Maize streak virus", "Tomato healthy",
            "Tomato leaf blight", "Tomato leaf curl", "Tomato septoria leaf spot",
            "Tomato_verticulium_wilt",
        ]

    def _preprocess(self, rgb: Image.Image) -> np.ndarray:
        """Match Ultralytics classify_transforms: shortest-edge bilinear resize -> center crop -> [0, 1] NCHW."""
        size = self.imgsz
        width, height = rgb.size
        if width < height:
            new_w = size
            new_h = int(round(height * (size / width)))
        else:
            new_h = size
            new_w = int(round(width * (size / height)))

        resized = rgb.resize((new_w, new_h), Image.Resampling.BILINEAR)
        left = (new_w - size) // 2
        top = (new_h - size) // 2
        cropped = resized.crop((left, top, left + size, top + size))

        arr = np.asarray(cropped, dtype=np.float32) / 255.0
        chw = np.transpose(arr, (2, 0, 1))
        return np.expand_dims(chw, axis=0)

    def _validate_image_content(self, rgb: Image.Image) -> None:
        """Reject images that are blank, low-quality, contain humans, or lack crop foliage."""
        width, height = rgb.size
        if min(width, height) < self.MIN_DIMENSION:
            raise UnsupportedImageError(
                "Image resolution is too small. Please upload a clearer photo of the crop."
            )

        sample = rgb.resize((224, 224))
        arr = np.asarray(sample)
        if float(arr.std()) < self.MIN_STD:
            raise UnsupportedImageError(
                "The uploaded image appears blank or lacks visual detail. Please upload a clear crop photo."
            )

        hsv = cv2.cvtColor(arr, cv2.COLOR_RGB2HSV)
        hue, sat, val = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
        if float(val.mean()) < self.MIN_LUMA or float(val.mean()) > self.MAX_LUMA:
            raise UnsupportedImageError(
                "The image is too dark or overexposed. Please take a well-lit photo of the crop."
            )
        if float(sat.mean()) < self.MIN_SATURATION:
            raise UnsupportedImageError(
                "No natural crop color detected. Please upload a color photo of cashew, cassava, maize, or tomato."
            )

        plant_fraction = float(
            ((hue >= 12) & (hue <= 88) & (sat >= 22) & (val >= 22)).mean()
        )
        self._check_human_content(rgb, arr, hsv, plant_fraction)

        if plant_fraction < self.MIN_PLANT_FRACTION:
            raise UnsupportedImageError(
                "No crop foliage or plant tissue detected. Please upload a close-up photo of cashew, cassava, maize, or tomato."
            )

    def _check_human_content(
        self,
        rgb: Image.Image,
        arr_224: np.ndarray,
        hsv_224: np.ndarray,
        plant_fraction: float,
    ) -> None:
        """Reject photos of human faces or people rather than crop plants."""
        width, height = rgb.size
        scale = min(1.0, 320.0 / max(width, height))
        resized = rgb.resize((max(64, int(width * scale)), max(64, int(height * scale))))
        arr = np.asarray(resized)
        gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
        ycrcb = cv2.cvtColor(arr, cv2.COLOR_RGB2YCrCb)
        hsv = cv2.cvtColor(arr, cv2.COLOR_RGB2HSV)

        for detector in self._face_cascades:
            faces = detector.detectMultiScale(
                gray, scaleFactor=1.15, minNeighbors=7, minSize=(32, 32)
            )
            for (x, y, fw, fh) in faces:
                roi_y = ycrcb[y : y + fh, x : x + fw]
                roi_h = hsv[y : y + fh, x : x + fw]
                skin = float(
                    ((roi_y[:, :, 1] >= 133) & (roi_y[:, :, 1] <= 178)
                     & (roi_y[:, :, 2] >= 77) & (roi_y[:, :, 2] <= 129)).mean()
                )
                green = float(
                    ((roi_h[:, :, 0] >= 28) & (roi_h[:, :, 0] <= 90)
                     & (roi_h[:, :, 1] >= 35)).mean()
                )
                if skin >= 0.25 and green < 0.25:
                    raise UnsupportedImageError(
                        "Human faces or portraits are not supported. Please upload a photo of a crop plant (cashew, cassava, maize, or tomato)."
                    )

        if self._hog is not None and plant_fraction < 0.35:
            _, weights = self._hog.detectMultiScale(
                arr_224, winStride=(8, 8), padding=(4, 4), scale=1.05
            )
            if len(weights) > 0 and float(max(weights)) > 0.6:
                raise UnsupportedImageError(
                    "The uploaded image appears to show a person rather than a crop leaf or fruit. Please upload a close-up plant photo."
                )

        ycrcb_224 = cv2.cvtColor(arr_224, cv2.COLOR_RGB2YCrCb)
        skin_fraction = float(
            ((ycrcb_224[:, :, 1] >= 133) & (ycrcb_224[:, :, 1] <= 178)
             & (ycrcb_224[:, :, 2] >= 77) & (ycrcb_224[:, :, 2] <= 129)).mean()
        )
        if skin_fraction > 0.35 and plant_fraction < 0.15:
            raise UnsupportedImageError(
                "The uploaded image does not appear to be a crop plant. Please upload a close-up photo of cashew, cassava, maize, or tomato."
            )

    def _check_ood_and_confidence(
        self,
        top_confidence: float,
        embedding: Optional[np.ndarray],
    ) -> None:
        """Reject inputs whose deep features or softmax confidence fall outside trained crops."""
        if self.class_centroids is not None and embedding is not None:
            emb = np.asarray(embedding, dtype=np.float32).reshape(-1)
            emb_norm = emb / (float(np.linalg.norm(emb)) + 1e-12)
            max_similarity = float(np.max(self.class_centroids @ emb_norm))
            if max_similarity < self.MIN_CENTROID_SIMILARITY:
                logger.info(
                    "OOD rejection: max_centroid_similarity=%.3f (< %.3f)",
                    max_similarity,
                    self.MIN_CENTROID_SIMILARITY,
                )
                raise UnsupportedImageError(
                    "This image does not match any supported crop (cashew, cassava, maize, or tomato). Please upload a clear close-up photo of the affected plant."
                )

        if top_confidence < self.MIN_CONFIDENCE:
            raise UnsupportedImageError(
                "Could not identify a supported crop condition with sufficient confidence. Please upload a clearer, well-lit close-up photo."
            )

    def predict(self, image: Image.Image, top_k: int = 5) -> Dict:
        """Predict disease from a PIL image."""
        if self.model is None:
            raise RuntimeError(
                f"ONNX model is not loaded. Expected weights at {self.model_path}"
            )

        rgb = image.convert("RGB")
        self._validate_image_content(rgb)
        tensor = self._preprocess(rgb)

        with self._infer_lock:
            outputs = self.model.run(None, {self._input_name: tensor})

        probs = np.asarray(outputs[0][0], dtype=np.float32)
        embedding = outputs[1][0] if len(outputs) > 1 else None

        sorted_indices = np.argsort(probs)[::-1]
        top_class_idx = int(sorted_indices[0])
        top_confidence = float(probs[top_class_idx])
        self._check_ood_and_confidence(top_confidence, embedding)

        disease_name = self._class_name(top_class_idx)
        top_predictions = [
            {
                "disease": self._class_name(int(idx)),
                "confidence": float(probs[int(idx)]),
            }
            for idx in sorted_indices[:top_k]
        ]

        logger.info("Prediction: %s (%.2f%%)", disease_name, top_confidence * 100)

        return {
            "disease_name": disease_name,
            "confidence": top_confidence,
            "top_predictions": top_predictions,
            "is_healthy": "healthy" in disease_name.lower(),
        }

    def _class_name(self, index: int) -> str:
        if 0 <= index < len(self.class_names):
            return self.class_names[index]
        return f"Class_{index}"

    def get_treatment_recommendation(self, disease_name: str) -> Dict:
        """Return treatment recommendation for a predicted disease."""
        if disease_name in self.treatments:
            return self.treatments[disease_name]

        disease_lower = disease_name.lower().replace("_", " ")
        for key, treatment in self.treatments.items():
            normalized_key = key.lower().replace("_", " ")
            if normalized_key in disease_lower or disease_lower in normalized_key:
                return treatment

        if "healthy" in disease_lower:
            return self.treatments["Healthy"]

        return {
            "medicine": "Consult agricultural expert",
            "dosage": "Professional assessment required",
            "application_method": "Seek expert guidance",
            "frequency": "N/A",
            "precautions": "Document symptoms and contact an extension officer",
        }

    def get_severity_level(self, confidence: float) -> str:
        """Determine confidence severity text."""
        return self.get_prediction_confidence_text(confidence)

    def get_prediction_confidence_text(self, confidence: float) -> str:
        """Return confidence guidance without assuming every prediction is disease."""
        if confidence >= 0.9:
            return "High confidence"
        if confidence >= 0.75:
            return "Medium confidence"
        return "Low confidence - Consider expert consultation"
