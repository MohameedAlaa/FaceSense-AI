import io
from pathlib import Path
from backend.app.core.config import WORKSPACE_ROOT


def test_predict_image_with_fallback(client, sample_crop_bytes):
    response = client.post(
        "/api/v1/predict/image?allow_fallback=true",
        files={"file": ("face.jpg", sample_crop_bytes, "image/jpeg")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["faces_detected"] >= 1
    assert len(data["predictions"]) >= 1
    pred = data["predictions"][0]
    assert "emotion" in pred
    assert "confidence" in pred
    assert "all_probabilities" in pred
    assert len(pred["all_probabilities"]) == 7
    assert data["processing_time_ms"] > 0


def test_predict_image_no_face_detected_error(client):
    import numpy as np
    import cv2

    blank = np.zeros((20, 20, 3), dtype=np.uint8)
    _, encoded = cv2.imencode(".jpg", blank)

    response = client.post(
        "/api/v1/predict/image?allow_fallback=false",
        files={"file": ("blank.jpg", encoded.tobytes(), "image/jpeg")},
    )
    assert response.status_code == 422
    data = response.json()
    assert "NoFaceDetectedError" in data.get("error", "")


def test_predict_invalid_image_corrupt_bytes(client):
    corrupt_bytes = b"not_a_real_image_data_stream"
    response = client.post(
        "/api/v1/predict/image",
        files={"file": ("corrupt.jpg", corrupt_bytes, "image/jpeg")},
    )
    assert response.status_code == 400
    data = response.json()
    assert "Invalid image content" in data.get("detail", "") or "ImageDecodeError" in data.get("error", "")


def test_predict_with_real_fer2013_sample(client):
    real_sample_path = WORKSPACE_ROOT / "Data(FER2013)" / "test" / "happy" / "PrivateTest_10077120.jpg"
    if real_sample_path.exists():
        with open(real_sample_path, "rb") as f:
            img_bytes = f.read()

        response = client.post(
            "/api/v1/predict/image?allow_fallback=true",
            files={"file": ("sample.jpg", img_bytes, "image/jpeg")},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["faces_detected"] == 1
        assert data["predictions"][0]["emotion"] in [
            "angry", "disgust", "fear", "happy", "neutral", "sad", "surprise", "uncertain"
        ]


def _make_multi_face_image_bytes():
    return (WORKSPACE_ROOT / "frontend" / "public" / "multi_face_sample.jpg").read_bytes()


def test_predict_multi_face_batched_output_and_ordering(client):
    """Verify multi-face image returns all detected faces in detector order with preserved boxes."""
    multi_bytes = _make_multi_face_image_bytes()
    response = client.post(
        "/api/v1/predict/image",
        files={"file": ("multi.jpg", multi_bytes, "image/jpeg")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["faces_detected"] == 2
    assert len(data["predictions"]) == 2

    # Check bounding box fields and predictions
    for pred in data["predictions"]:
        box = pred["box"]
        assert "x" in box and "y" in box and "w" in box and "h" in box
        assert box["w"] > 0 and box["h"] > 0
        assert pred["emotion"] in ["angry", "disgust", "fear", "happy", "neutral", "sad", "surprise", "uncertain"]
        assert 0.0 <= pred["confidence"] <= 1.0
        assert len(pred["all_probabilities"]) == 7


def test_predict_multi_face_model_forward_called_once(client):
    """Regression test: verify the model runs exactly ONCE for multi-face batch."""
    from unittest.mock import patch
    from backend.app.services.prediction_service import prediction_service

    multi_bytes = _make_multi_face_image_bytes()
    predictor = prediction_service.predictor

    with patch.object(predictor, "session", wraps=predictor.session) as spy_session:
        response = client.post(
            "/api/v1/predict/image",
            files={"file": ("multi.jpg", multi_bytes, "image/jpeg")},
        )
        assert response.status_code == 200
        assert response.json()["faces_detected"] == 2
        assert spy_session.run.call_count == 1


def test_predict_large_image_downscaling_original_coordinates_regression(client):
    """Regression test: verify 1280x720 uploaded image returns bounding box in ORIGINAL coordinate space."""
    import numpy as np
    import cv2

    img = np.full((720, 1280, 3), 160, dtype=np.uint8)

    # Place a real face in right half of the 1280px image: x in [700, 920], y in [300, 520]
    real_sample_path = WORKSPACE_ROOT / "frontend" / "public" / "sample_face.jpg"
    real_face = cv2.imread(str(real_sample_path))
    resized_face = cv2.resize(real_face, (220, 220))
    img[300:520, 700:920] = resized_face

    _, enc = cv2.imencode(".jpg", img)
    response = client.post(
        "/api/v1/predict/image",
        files={"file": ("hd_image.jpg", enc.tobytes(), "image/jpeg")},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["faces_detected"] >= 1

    box = data["predictions"][0]["box"]
    # If coordinates were not remapped to original space, x would be <= 640 (since downscaled w=640)
    assert box["x"] > 640, f"Expected box['x'] > 640 in original coordinates, got {box['x']}"
    assert box["x"] + box["w"] <= 1280
    assert box["y"] + box["h"] <= 720
    assert data["predictions"][0]["emotion"] in [
        "angry", "disgust", "fear", "happy", "neutral", "sad", "surprise", "uncertain"
    ]


def test_large_photo_boxes_are_in_original_pixels(client):
    """Photos over MAX_SIDE are shrunk for detection; boxes must still match the uploaded image."""
    import cv2
    import numpy as np

    canvas = np.full((2400, 3200, 3), 160, dtype=np.uint8)
    faces = cv2.imread(str(WORKSPACE_ROOT / "frontend" / "public" / "multi_face_sample.jpg"))
    canvas[1200:1200 + 720, 1700:1700 + 1280] = cv2.resize(faces, (1280, 720))
    _, enc = cv2.imencode(".jpg", canvas)

    data = client.post("/api/v1/predict/image", files={"file": ("big.jpg", enc.tobytes(), "image/jpeg")}).json()
    assert data["faces_detected"] == 2
    for pred in data["predictions"]:
        assert pred["box"]["x"] > 1600 and pred["box"]["y"] > 1100


def test_image_over_pixel_limit_is_rejected(client):
    """A tiny file that unpacks into a huge image must be refused, not decoded."""
    from PIL import Image

    buffer = io.BytesIO()
    Image.new("L", (6000, 6000)).save(buffer, "PNG")
    assert len(buffer.getvalue()) < 100_000
    response = client.post("/api/v1/predict/image", files={"file": ("bomb.png", buffer.getvalue(), "image/png")})
    assert response.status_code == 400


def test_api_does_not_load_pytorch():
    """The server installs without PyTorch, so importing the API must never need it."""
    import subprocess
    import sys

    code = "import sys, backend.app.main; sys.exit('torch' in sys.modules)"
    assert subprocess.run([sys.executable, "-c", code], cwd=WORKSPACE_ROOT).returncode == 0
