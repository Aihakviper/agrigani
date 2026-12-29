"""
AgriGani ML Service - FastAPI Application with YOLOv8
"""

import hmac
import logging
import os
from typing import Dict, List, Optional

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, HttpUrl

try:
    from .model import DiseasePredictor, UnsupportedImageError
    from .utils import download_image
except ImportError:
    from model import DiseasePredictor, UnsupportedImageError
    from utils import download_image

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

SUPPORTED_CROPS = ["Cashew", "Cassava", "Maize", "Tomato"]

app = FastAPI(
    title="AgriGani ML Service - YOLOv8",
    description="AI-powered crop disease prediction using YOLOv8",
    version="2.0.0",
)

cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "ML_CORS_ORIGINS",
        "http://localhost:8000,http://127.0.0.1:8000",
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-ML-API-Key"],
)

predictor = DiseasePredictor()


def verify_ml_api_key(x_ml_api_key: Optional[str] = Header(default=None)) -> None:
    """Require X-ML-API-Key on prediction calls when ML_API_KEY is configured."""
    expected_key = os.getenv("ML_API_KEY", "").strip()
    if not expected_key:
        return
    if not x_ml_api_key or not hmac.compare_digest(x_ml_api_key, expected_key):
        raise HTTPException(status_code=401, detail="Invalid or missing ML API key.")


class PredictionRequest(BaseModel):
    """Request model for disease prediction"""
    image_url: HttpUrl
    metadata: Optional[Dict] = {}


class TopPrediction(BaseModel):
    """Single prediction in top-k results"""
    disease: str
    confidence: float


class PredictionResponse(BaseModel):
    """Response model for disease prediction"""
    disease_name: str
    disease_confidence: float
    is_healthy: bool
    severity: str
    top_predictions: List[TopPrediction]
    treatment_recommendation: Dict
    vendor_info: List = []
    ml_model_version: str


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "service": "AgriGani ML Service - YOLOv8",
        "version": "2.0.0",
        "status": "running",
        "model": "YOLOv8s-cls",
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy" if predictor.model is not None else "degraded",
        "model_loaded": predictor.model is not None,
        "model_type": "YOLOv8",
        "classes_loaded": len(predictor.class_names),
        "supported_crops": SUPPORTED_CROPS,
    }


@app.get("/model/info")
async def model_info():
    """Get model information"""
    return {
        "model_version": "YOLOv8s-cls v2.0",
        "model_type": "YOLOv8 Classification",
        "framework": "ONNX Runtime",
        "input_size": [predictor.imgsz, predictor.imgsz, 3],
        "classes": predictor.class_names,
        "num_classes": len(predictor.class_names),
        "supported_crops": SUPPORTED_CROPS,
        "test_accuracy": "89.39%",
        "evaluated_images": 3448,
    }


@app.post(
    "/predict/",
    response_model=PredictionResponse,
    dependencies=[Depends(verify_ml_api_key)],
)
async def predict_disease(request: PredictionRequest):
    """Predict crop disease from an allowlisted image URL."""
    try:
        logger.info("Received prediction request for host: %s", request.image_url.host)

        image = download_image(str(request.image_url))
        prediction = predictor.predict(image)
        severity = predictor.get_severity_level(prediction["confidence"])
        treatment = predictor.get_treatment_recommendation(prediction["disease_name"])

        response = PredictionResponse(
            disease_name=prediction["disease_name"],
            disease_confidence=prediction["confidence"],
            is_healthy=prediction.get("is_healthy", False),
            severity=severity,
            top_predictions=prediction.get("top_predictions", []),
            treatment_recommendation=treatment,
            vendor_info=[],
            ml_model_version="YOLOv8s-cls-v2.0",
        )

        logger.info(
            "Prediction: %s (%.2f%%)",
            prediction["disease_name"],
            prediction["confidence"] * 100,
        )
        return response

    except UnsupportedImageError as exc:
        logger.warning("Rejected unsupported image: %s", exc)
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ValueError as exc:
        logger.warning("Invalid image URL or image payload: %s", exc)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception("Prediction failed unexpectedly: %s", exc)
        raise HTTPException(
            status_code=500,
            detail="Prediction failed due to an internal error.",
        ) from exc


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8001"))
    uvicorn.run(app, host="0.0.0.0", port=port)
