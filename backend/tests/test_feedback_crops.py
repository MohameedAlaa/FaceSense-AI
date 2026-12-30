"""
Regression and Integration Tests for Face Crop Feedback Storage
Verifies:
1. Real face crop base64 is decoded and stored with its record.
2. When image_base64 is omitted, image_path is None and NO fake image is stored.
3. Bounding box coordinates [x, y, w, h] and face_index are persisted accurately.
4. Multi-face independent crops map accurately to each distinct face.
5. Invalid image payloads are safely rejected.
"""

import base64
import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.core.config import settings
from backend.app.core.security import create_access_token
from backend.app.models.feedback import FeedbackRecord
from backend.app.models.user import User


@pytest.fixture
def test_client():
    return TestClient(app)


def _stored(session, record_id):
    record = session.query(FeedbackRecord).filter_by(feedback_id=record_id).one()
    crop = cv2.imdecode(np.frombuffer(record.image_data, np.uint8), cv2.IMREAD_COLOR) if record.image_data else None
    return record, crop


def _create_synthetic_face_jpeg_base64(width=100, height=100, color=(120, 140, 180)):
    """Generates a valid test face crop image encoded as Base64 JPEG."""
    img = np.full((height, width, 3), color, dtype=np.uint8)
    # Add simple facial landmark features so it's not a solid flat color
    cv2.circle(img, (width // 3, height // 3), width // 8, (40, 50, 60), -1)
    cv2.circle(img, (2 * width // 3, height // 3), width // 8, (40, 50, 60), -1)
    cv2.rectangle(img, (width // 3, 2 * height // 3), (2 * width // 3, 3 * height // 4), (50, 60, 200), -1)
    _, buffer = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 90])
    b64_str = base64.b64encode(buffer).decode("utf-8")
    return f"data:image/jpeg;base64,{b64_str}", img


def test_feedback_submission_with_real_crop(client_with_db, test_db_session):
    """Submitting feedback with valid image_base64 stores the real image crop and its metadata."""
    b64_crop, orig_img = _create_synthetic_face_jpeg_base64(120, 120)

    payload = {
        "feedback_type": "correct",
        "predicted_emotion": "happy",
        "confidence": 0.94,
        "face_index": 0,
        "bounding_box": [50, 60, 120, 120],
        "image_base64": b64_crop,
        "notes": "Webcam face crop regression test",
    }

    response = client_with_db.post(f"{settings.API_V1_STR}/feedback", json=payload)
    assert response.status_code == 201
    data = response.json()
    assert data["status"] == "success"
    record_id = data["record_id"]

    record, crop = _stored(test_db_session, record_id)
    assert record.state == "correct"
    assert record.predicted_emotion == "happy"
    assert record.bounding_box == [50, 60, 120, 120]
    assert record.face_index == 0
    assert record.image_path is not None
    assert crop.shape == (120, 120, 3)
    # Ensure it's NOT a flat black image
    assert crop.mean() > 10.0


def test_feedback_submission_without_crop_does_not_create_fake_image(client_with_db, test_db_session):
    """When image_base64 is omitted, image_path must be None and NO fake image should be written."""
    payload = {
        "feedback_type": "uncertain",
        "predicted_emotion": "neutral",
        "confidence": 0.45,
        "face_index": 1,
        "bounding_box": [200, 150, 80, 80],
        "image_base64": None,
        "notes": "Feedback without image crop",
    }

    response = client_with_db.post(f"{settings.API_V1_STR}/feedback", json=payload)
    assert response.status_code == 201
    record_id = response.json()["record_id"]

    record, crop = _stored(test_db_session, record_id)
    assert record.image_path is None, "When image_base64 is omitted, image_path must be None"
    assert crop is None, "No dummy image should be created when image_base64 is None"
    assert record.bounding_box == [200, 150, 80, 80]
    assert record.face_index == 1


def test_multi_face_independent_crops(client_with_db, test_db_session):
    """Submitting feedback for Face 01 and Face 02 produces two distinct records with their respective crops."""
    b64_face1, _ = _create_synthetic_face_jpeg_base64(80, 80, color=(100, 150, 200))
    b64_face2, _ = _create_synthetic_face_jpeg_base64(95, 95, color=(200, 100, 150))

    # Submit Face 01
    res1 = client_with_db.post(
        f"{settings.API_V1_STR}/feedback",
        json={
            "feedback_type": "correct",
            "predicted_emotion": "happy",
            "confidence": 0.92,
            "face_index": 0,
            "bounding_box": [50, 50, 80, 80],
            "image_base64": b64_face1,
        },
    )
    assert res1.status_code == 201
    id1 = res1.json()["record_id"]

    # Submit Face 02
    res2 = client_with_db.post(
        f"{settings.API_V1_STR}/feedback",
        json={
            "feedback_type": "incorrect",
            "predicted_emotion": "sad",
            "corrected_emotion": "neutral",
            "confidence": 0.65,
            "face_index": 1,
            "bounding_box": [300, 150, 95, 95],
            "image_base64": b64_face2,
        },
    )
    assert res2.status_code == 201
    id2 = res2.json()["record_id"]

    r1, img1 = _stored(test_db_session, id1)
    r2, img2 = _stored(test_db_session, id2)
    assert r1.bounding_box == [50, 50, 80, 80]
    assert r1.face_index == 0
    assert r2.bounding_box == [300, 150, 95, 95]
    assert r2.face_index == 1
    assert r1.image_path != r2.image_path
    assert img1.shape == (80, 80, 3)
    assert img2.shape == (95, 95, 3)


def test_invalid_image_base64_rejected(client_with_db):
    """Submitting corrupt or invalid base64 image data is rejected with 422."""
    payload = {
        "feedback_type": "correct",
        "predicted_emotion": "happy",
        "confidence": 0.90,
        "image_base64": "not-valid-base64!!!",
    }
    response = client_with_db.post(f"{settings.API_V1_STR}/feedback", json=payload)
    assert response.status_code == 422


def test_crop_survives_losing_the_disk_and_shows_in_history(client_with_db, test_db_session):
    """Hosted disks are wiped on deploy: the crop must come from the database, for its owner and admins only."""
    users = [User(email=f"{n}@example.com", password_hash="pw", role=r) for n, r in
             (("owner", "user"), ("other", "user"), ("boss", "admin"))]
    test_db_session.add_all(users)
    test_db_session.commit()
    owner, other, boss = ({"Authorization": f"Bearer {create_access_token(u.id, u.role)}"} for u in users)

    ok, enc = cv2.imencode(".jpg", np.full((900, 700, 3), 120, np.uint8))
    body = {"feedback_type": "incorrect", "predicted_emotion": "sad", "corrected_emotion": "neutral",
            "confidence": 0.6, "image_base64": base64.b64encode(enc).decode()}
    assert client_with_db.post("/api/v1/feedback", json=body, headers=owner).status_code == 201

    mine = client_with_db.get("/api/v1/feedback/mine", headers=owner).json()
    assert mine["total"] == 1 and mine["items"][0]["corrected_emotion"] == "neutral"
    url = mine["items"][0]["image_url"]
    crop = cv2.imdecode(np.frombuffer(client_with_db.get(url, headers=owner).content, np.uint8), cv2.IMREAD_COLOR)
    assert max(crop.shape) == 256
    assert client_with_db.get(url, headers=boss).status_code == 200
    assert client_with_db.get(url, headers=other).status_code == 403
    assert client_with_db.get("/api/v1/feedback/mine", headers=other).json()["total"] == 0
    assert client_with_db.get("/api/v1/feedback/mine").status_code == 401


def test_only_approved_feedback_is_pulled_for_training(test_db_session, tmp_path):
    from backend.app.models.feedback import FeedbackRecord
    from scripts.pull_feedback import pull

    for name, status in (("a", "approved"), ("b", "pending"), ("c", "rejected")):
        test_db_session.add(FeedbackRecord(
            feedback_id=name, state="correct", predicted_emotion="happy", confidence=0.9,
            image_data=b"jpeg", review_status=status, final_label="happy",
        ))
    test_db_session.commit()
    assert pull(test_db_session, tmp_path) == 1
    assert (tmp_path / "images" / "a.jpg").read_bytes() == b"jpeg"
