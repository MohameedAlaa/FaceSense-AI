"""The served scores blend two models, and large photos are opened without filling the server's memory."""

import cv2
import numpy as np
import pytest

from backend.app.core.config import WORKSPACE_ROOT, settings
from backend.app.services.prediction_service import ImageDecodeError, prediction_service
from ml.inference.onnx_predictor import OnnxEmotionPredictor

PORTRAIT = cv2.imread(str(WORKSPACE_ROOT / "frontend" / "public" / "demo" / "portrait.jpg"))


def vector(result):
    return np.array(list(result["probabilities"].values()))


def test_scores_blend_both_models():
    both = prediction_service.predictor
    first = OnnxEmotionPredictor(settings.MODEL_ONNX_PATH)
    faces = [PORTRAIT, PORTRAIT[60:360, 120:420], cv2.cvtColor(PORTRAIT, cv2.COLOR_BGR2GRAY)]
    for face, alone, joined in zip(faces, first.predict_batch(faces), both.predict_batch(faces)):
        second = both.second.scores(face)
        assert second.sum() == pytest.approx(1, abs=1e-5)
        np.testing.assert_allclose(vector(joined), (1 - both.second.weight) * vector(alone) + both.second.weight * second, atol=1e-6)
    assert both.model_version == f"{first.model_version} + {both.second.version}"


def test_boxes_of_a_large_photo_are_in_its_own_pixels():
    small = prediction_service.predict_image(cv2.imencode(".jpg", PORTRAIT)[1].tobytes()).predictions[0].box
    large_photo = cv2.resize(PORTRAIT, None, fx=7, fy=7)
    assert max(large_photo.shape) >= 3200
    large = prediction_service.predict_image(cv2.imencode(".jpg", large_photo)[1].tobytes()).predictions[0].box
    for name in "xywh":
        assert getattr(large, name) / 7 == pytest.approx(getattr(small, name), abs=0.06 * small.w)


def test_a_photo_over_the_pixel_limit_is_refused():
    huge = cv2.imencode(".jpg", np.zeros((5100, 5100, 3), np.uint8))[1].tobytes()
    with pytest.raises(ImageDecodeError):
        prediction_service.predict_image(huge)
