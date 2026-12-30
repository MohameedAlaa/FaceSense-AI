"""Advice about the photo. Every damaged portrait must name its own problem, and a good one none."""

import cv2
import numpy as np
import pytest

from backend.app.core.config import WORKSPACE_ROOT
from ml.inference.quality import find_problems

PORTRAIT = cv2.imread(str(WORKSPACE_ROOT / "frontend" / "public" / "demo" / "portrait.jpg"))


def read(client, image, query=""):
    answer = client.post(
        f"/api/v1/predict/image{query}",
        files={"file": ("photo.png", cv2.imencode(".png", image)[1].tobytes(), "image/png")},
    )
    assert answer.status_code == 200, answer.text
    return answer.json()["predictions"][0]


def light(amount):
    return np.clip(PORTRAIT * float(amount), 0, 255).astype(np.uint8)


@pytest.mark.parametrize("photo, problem", [
    (light(0.25), "dark"),
    (light(4), "bright"),
    (np.clip((PORTRAIT - 128.0) * 0.1 + 128, 0, 255).astype(np.uint8), "flat"),
    (cv2.GaussianBlur(PORTRAIT, (0, 0), 18), "blurry"),
    (cv2.resize(PORTRAIT, (30, 30), interpolation=cv2.INTER_AREA), "small"),
])
def test_each_problem_is_named(photo, problem):
    assert find_problems(photo) == [problem]


def test_a_good_photo_gets_no_advice(client):
    assert read(client, PORTRAIT)["problems"] == []


def test_a_face_cut_by_the_edge_is_reported_and_still_read(client):
    face = read(client, PORTRAIT)
    middle = face["box"]["x"] + face["box"]["w"] // 2
    cut = read(client, PORTRAIT[:, middle - face["box"]["w"] // 5:])
    assert "cut_off" in cut["problems"]
    assert len(cut["all_probabilities"]) == 7


def test_reading_the_whole_picture_is_not_called_cut_off(client):
    plain = np.random.default_rng(1).integers(60, 200, (120, 120, 3), np.uint8)
    assert "cut_off" not in read(client, plain, "?allow_fallback=true")["problems"]
