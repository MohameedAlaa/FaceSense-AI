import io
import os
import time
import logging
import threading
from typing import Optional, List, Tuple
import cv2
import numpy as np
from PIL import Image

from backend.app.core.config import settings
from backend.app.schemas.predict import BoundingBox, FacePredictionItem, ImagePredictionResponse
from ml.detection.detector import FaceDetector
from ml.inference.onnx_predictor import OnnxEmotionPredictor
from ml.inference.quality import find_problems

logger = logging.getLogger(__name__)

# Larger photos are shrunk to this side before detection; boxes are returned in original pixels.
MAX_SIDE = 1600
MAX_PIXELS = int(os.environ["OPENCV_IO_MAX_IMAGE_PIXELS"])  # set in backend/app/__init__.py

# Photos accepted at once, the one being read included. The free server needs a few seconds for each.
MAX_WAITING = 5


class BackendError(Exception):
    """Base exception for backend service errors."""
    pass


class ImageDecodeError(BackendError):
    """Raised when uploaded image bytes cannot be decoded."""
    pass


class NoFaceDetectedError(BackendError):
    """Raised when no face is found in an image and fallback is not permitted."""
    pass


class ServerBusyError(BackendError):
    """Raised when too many photos are already waiting."""
    pass


class ImagePredictionService:
    def __init__(
        self,
        detector: Optional[FaceDetector] = None,
        predictor: Optional[OnnxEmotionPredictor] = None,
    ):
        self._detector = detector
        self._predictor = predictor
        # One photo at a time: several large ones at once would exhaust a 512 MB server
        self._lock = threading.Lock()
        self._places = threading.BoundedSemaphore(MAX_WAITING)

    @property
    def detector(self) -> FaceDetector:
        if self._detector is None:
            self._detector = FaceDetector()
        return self._detector

    @property
    def predictor(self) -> OnnxEmotionPredictor:
        if self._predictor is None:
            self._predictor = OnnxEmotionPredictor(
                model_path=settings.MODEL_ONNX_PATH,
                confidence_threshold=settings.DEFAULT_CONFIDENCE_THRESHOLD,
                second_model_path=settings.SECOND_MODEL_PATH,
            )
        return self._predictor

    def predict_image(
        self,
        image_bytes: bytes,
        confidence_threshold: Optional[float] = None,
        allow_fallback: bool = False,
    ) -> ImagePredictionResponse:
        """
        Runs face detection and emotion classification on an image provided as bytes.

        Args:
            image_bytes: Raw bytes of the uploaded image.
            confidence_threshold: Optional threshold override.
            allow_fallback: If True, falls back to full frame if no faces detected.

        Returns:
            ImagePredictionResponse containing detected faces and emotion predictions.

        Raises:
            ImageDecodeError: If image bytes cannot be decoded.
            NoFaceDetectedError: If no face is detected and allow_fallback is False.
            ServerBusyError: If too many photos are already waiting.
        """
        if not image_bytes:
            raise ImageDecodeError("Empty image file provided.")

        if not self._places.acquire(blocking=False):
            raise ServerBusyError("The server is busy with other photos. Try again in a few seconds.")
        try:
            with self._lock:
                return self._predict(image_bytes, confidence_threshold, allow_fallback)
        finally:
            self._places.release()

    def _predict(
        self, image_bytes: bytes, confidence_threshold: Optional[float], allow_fallback: bool
    ) -> ImagePredictionResponse:
        start_time = time.perf_counter()

        try:
            full_size = Image.open(io.BytesIO(image_bytes)).size  # reads only the header
            # A large JPEG is opened at half size, a quarter of the memory
            mode = cv2.IMREAD_REDUCED_COLOR_2 if max(full_size) >= 2 * MAX_SIDE else cv2.IMREAD_COLOR
            fits = full_size[0] * full_size[1] <= MAX_PIXELS
            img_bgr = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), mode) if fits else None
        except (cv2.error, OSError, ValueError, Image.DecompressionBombError):
            img_bgr = None
        if img_bgr is None or img_bgr.size == 0:
            raise ImageDecodeError("This photo could not be read. Use a JPEG, PNG or WebP under 25 megapixels.")

        h, w = img_bgr.shape[:2]
        shrink = max(h, w) / MAX_SIDE
        if shrink > 1:
            size = (max(1, round(w / shrink)), max(1, round(h / shrink)))
            img_bgr = cv2.resize(img_bgr, size, interpolation=cv2.INTER_AREA)
        scale = max(full_size) / max(img_bgr.shape[:2])

        bboxes = self.detector.detect_faces(img_bgr)
        is_fallback = False

        if len(bboxes) == 0:
            if allow_fallback:
                h, w = img_bgr.shape[:2]
                bboxes = [(0, 0, int(w), int(h))]
                is_fallback = True
            else:
                raise NoFaceDetectedError("No face detected in this image.")

        threshold = (
            confidence_threshold
            if confidence_threshold is not None
            else settings.DEFAULT_CONFIDENCE_THRESHOLD
        )

        face_crops = []
        for bbox in bboxes:
            if is_fallback:
                face_crop = img_bgr.copy()
            else:
                face_crop = self.detector.crop_face(img_bgr, bbox, margin_ratio=0.05)
            face_crops.append(face_crop)

        batch_results = self.predictor.predict_batch(
            face_crops,
            confidence_threshold=threshold,
        )

        img_h, img_w = img_bgr.shape[:2]
        predictions: List[FacePredictionItem] = []
        for bbox, face_crop, pred_result in zip(bboxes, face_crops, batch_results):
            left, top, box_w, box_h = bbox
            at_edge = left <= 1 or top <= 1 or left + box_w >= img_w - 1 or top + box_h >= img_h - 1
            x, y, w, h = (int(v * scale) for v in bbox)
            predictions.append(
                FacePredictionItem(
                    box=BoundingBox(x=x, y=y, w=w, h=h),
                    emotion=pred_result["predicted_emotion"],
                    confidence=float(pred_result["confidence"]),
                    all_probabilities={
                        k: float(v) for k, v in pred_result.get("probabilities", {}).items()
                    },
                    problems=find_problems(face_crop, cut_off=at_edge and not is_fallback),
                )
            )

        duration_ms = (time.perf_counter() - start_time) * 1000.0

        return ImagePredictionResponse(
            faces_detected=len(predictions),
            predictions=predictions,
            processing_time_ms=round(duration_ms, 2),
        )


prediction_service = ImagePredictionService()
