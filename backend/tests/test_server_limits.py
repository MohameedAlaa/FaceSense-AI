"""What keeps one visitor from exhausting the server: body size, sign-in attempts per account and the photo queue."""
import threading

import pytest

from backend.app.core.rate_limit import rate_limit_account
from backend.app.main import MAX_BODY_BYTES
from backend.app.services.prediction_service import MAX_WAITING, ImagePredictionService, ServerBusyError

LOGIN = "/api/v1/auth/login"


def test_oversized_body_is_refused_before_it_is_read(client):
    sent = 0

    def endless():  # no Content-Length, so only counting can stop it
        nonlocal sent
        for _ in range(200):
            sent += 1024 * 1024
            yield b"x" * 1024 * 1024

    for path, kind in (("/api/v1/feedback", "application/json"), ("/api/v1/predict/image", "multipart/form-data; boundary=x")):
        declared = client.post(path, content=b"x" * (MAX_BODY_BYTES + 1), headers={"Content-Type": kind})
        assert declared.status_code == 413
        assert client.post(path, content=endless(), headers={"Content-Type": kind}).status_code == 413


def test_body_limit_stops_reading_at_the_limit():
    """The rest of a huge upload must never be pulled in."""
    import asyncio

    from backend.app.main import app

    pulled, answers = 0, []

    async def receive():
        nonlocal pulled
        pulled += 1024 * 1024
        return {"type": "http.request", "body": b"x" * 1024 * 1024, "more_body": pulled < 200 * 1024 * 1024}

    async def send(message):
        answers.append(message)

    scope = {"type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1", "method": "POST", "scheme": "http",
             "path": "/api/v1/feedback", "raw_path": b"/api/v1/feedback", "query_string": b"", "root_path": "",
             "headers": [(b"content-type", b"application/json")], "client": ("1.2.3.4", 1), "server": ("test", 80)}
    asyncio.run(app(scope, receive, send))
    assert answers[0]["status"] == 413
    assert pulled <= MAX_BODY_BYTES + 1024 * 1024


def test_changing_address_does_not_reset_the_limit_for_an_account(client_with_db):
    from fastapi.testclient import TestClient

    from backend.app.main import app

    client_with_db.post("/api/v1/auth/register", json={"email": "victim@example.com", "password": "the-right-password"})

    def attempt(n, email="victim@example.com", password="wrong"):
        visitor = TestClient(app, client=(f"10.0.{n // 250}.{n % 250}", 1))
        return visitor.post(LOGIN, data={"username": email, "password": password})

    codes = [attempt(n).status_code for n in range(rate_limit_account.times)]
    assert set(codes) == {400}
    blocked = attempt(900, email="VICTIM@example.com", password="the-right-password")
    assert blocked.status_code == 429 and "Retry-After" in blocked.headers
    assert attempt(901, email="someone.else@example.com").status_code == 400


def test_photo_queue_is_bounded(client, sample_image_bytes, monkeypatch):
    service = ImagePredictionService()
    entered, release = threading.Semaphore(0), threading.Event()

    def slow(*_):
        entered.release()
        release.wait(10)

    monkeypatch.setattr(service, "_predict", slow)
    waiting = [threading.Thread(target=service.predict_image, args=(b"photo",)) for _ in range(MAX_WAITING)]
    for thread in waiting:
        thread.start()
    assert entered.acquire(timeout=5)
    while service._places._value:  # every place taken
        pass
    with pytest.raises(ServerBusyError):
        service.predict_image(b"photo")

    monkeypatch.setattr("backend.app.api.v1.endpoints.predict.prediction_service", service)
    answer = client.post("/api/v1/predict/image", files={"file": ("a.jpg", sample_image_bytes, "image/jpeg")})
    assert answer.status_code == 503 and answer.headers["Retry-After"]

    release.set()
    for thread in waiting:
        thread.join(5)
    service.predict_image(b"photo")  # places are given back
