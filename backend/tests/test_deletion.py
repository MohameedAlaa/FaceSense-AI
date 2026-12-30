"""People can remove what they saved, and only what they saved."""
import base64

import cv2
import numpy as np
import pytest

from backend.app.models.feedback import FeedbackRecord
from backend.app.models.user import User

PASSWORD = "local-test-pass"


@pytest.fixture
def people(client_with_db, test_db_session):
    headers = {}
    for name in ("owner", "other"):
        email = f"{name}@example.com"
        client_with_db.post("/api/v1/auth/register", json={"email": email, "password": PASSWORD})
        token = client_with_db.post("/api/v1/auth/login", data={"username": email, "password": PASSWORD}).json()["access_token"]
        headers[name] = {"Authorization": f"Bearer {token}"}
    return headers


def save(client, headers):
    crop = base64.b64encode(cv2.imencode(".jpg", np.full((90, 90, 3), 120, np.uint8))[1]).decode()
    body = {"feedback_type": "correct", "predicted_emotion": "happy", "confidence": 0.9, "image_base64": crop}
    return client.post("/api/v1/feedback", json=body, headers=headers).json()["record_id"]


def test_a_label_can_be_deleted_by_its_owner_only(client_with_db, test_db_session, people, isolated_feedback_service):
    record = save(client_with_db, people["owner"])
    url = client_with_db.get("/api/v1/feedback/mine", headers=people["owner"]).json()["items"][0]["image_url"]

    assert client_with_db.delete(f"/api/v1/feedback/{record}").status_code == 401
    assert client_with_db.delete(f"/api/v1/feedback/{record}", headers=people["other"]).status_code == 404
    assert client_with_db.delete(f"/api/v1/feedback/{record}", headers=people["owner"]).status_code == 204

    assert client_with_db.get("/api/v1/feedback/mine", headers=people["owner"]).json()["total"] == 0
    assert client_with_db.get(url, headers=people["owner"]).status_code in (403, 404)
    assert test_db_session.query(FeedbackRecord).count() == 0
    assert not [f for f in isolated_feedback_service._feedback_dir.rglob("*") if f.is_file()], "a copy of the face stayed on disk"


def test_deleting_an_account_removes_it_and_its_labels(client_with_db, test_db_session, people):
    save(client_with_db, people["owner"])
    kept = save(client_with_db, people["other"])

    wrong = client_with_db.request("DELETE", "/api/v1/auth/me", json={"password": "nope"}, headers=people["owner"])
    assert wrong.status_code == 400 and test_db_session.query(User).count() == 2

    done = client_with_db.request("DELETE", "/api/v1/auth/me", json={"password": PASSWORD}, headers=people["owner"])
    assert done.status_code == 204
    assert [r.feedback_id for r in test_db_session.query(FeedbackRecord)] == [kept]
    assert [u.email for u in test_db_session.query(User)] == ["other@example.com"]
    assert client_with_db.get("/api/v1/auth/me", headers=people["owner"]).status_code == 401


def test_the_only_administrator_cannot_leave(client_with_db, test_db_session, people):
    """A new one can only be created while there are no accounts at all."""
    test_db_session.query(User).filter(User.email == "owner@example.com").update({"role": "admin"})
    test_db_session.commit()

    def leave():
        return client_with_db.request("DELETE", "/api/v1/auth/me", json={"password": PASSWORD}, headers=people["owner"]).status_code

    assert leave() == 409
    test_db_session.query(User).filter(User.email == "other@example.com").update({"role": "admin"})
    test_db_session.commit()
    assert leave() == 204
