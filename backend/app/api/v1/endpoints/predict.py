from typing import Optional
from fastapi import APIRouter, File, UploadFile, Query, Depends
from fastapi.concurrency import run_in_threadpool

from backend.app.schemas.predict import ImagePredictionResponse
from backend.app.services.prediction_service import prediction_service
from backend.app.core.upload_security import validate_image_file
from backend.app.core.rate_limit import rate_limit_predict

router = APIRouter()


@router.post("/image", response_model=ImagePredictionResponse, tags=["Prediction"], dependencies=[Depends(rate_limit_predict)])
async def predict_image(
    file: UploadFile = File(..., description="Image file (JPEG, PNG, etc.) to analyze"),
    confidence_threshold: Optional[float] = Query(
        None, ge=0.0, le=1.0, description="Minimum confidence threshold (0.0 to 1.0)"
    ),
    allow_fallback: bool = Query(
        False, description="If True, treats entire image as face when face detector detects no faces"
    ),
) -> ImagePredictionResponse:
    """
    Detects faces in the uploaded image and predicts facial expressions/emotions
    for each detected face.
    """
    contents = await validate_image_file(file)
    # Inference takes long enough to freeze every other request if it ran on the event loop
    return await run_in_threadpool(
        prediction_service.predict_image,
        image_bytes=contents,
        confidence_threshold=confidence_threshold,
        allow_fallback=allow_fallback,
    )
