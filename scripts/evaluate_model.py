"""Measure the served model on the FER2013 test set, with and without photos that are also in the training set.

    python scripts/evaluate_model.py           # print the scores
    python scripts/evaluate_model.py --write   # also update the numbers the web app shows
"""
import argparse
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from ml.inference.onnx_predictor import OnnxEmotionPredictor  # noqa: E402

METRICS = ROOT / "frontend/src/data/model-metrics.json"
DUPLICATE = 0.97  # correlation of 16x16 thumbnails above which two images count as the same photo


def load(split, labels):
    files = [(p, i) for i, c in enumerate(labels) for p in sorted((ROOT / "Data(FER2013)" / split / c).iterdir())]
    with ThreadPoolExecutor(8) as pool:
        images = list(pool.map(lambda f: cv2.imdecode(np.fromfile(f[0], np.uint8), cv2.IMREAD_GRAYSCALE), files))
    return np.stack(images), np.array([label for _, label in files])


def signature(images):
    s = np.stack([cv2.resize(i, (16, 16), interpolation=cv2.INTER_AREA) for i in images]).reshape(len(images), -1)
    s = s.astype("f4") - s.mean(1, keepdims=True, dtype="f4")
    return s / (np.linalg.norm(s, axis=1, keepdims=True) + 1e-6)


def unseen(images, reference):
    """Mask of images that have no near-duplicate, mirrored or not, in reference."""
    a, best = signature(images), np.zeros(len(images), "f4")
    for ref in (reference, reference[:, :, ::-1]):
        b = signature(ref)
        for i in range(0, len(b), 4096):
            best = np.maximum(best, (a @ b[i : i + 4096].T).max(1))
    return best < DUPLICATE


def score(truth, guess):
    return {"n": len(truth), "accuracy": round(float(accuracy_score(truth, guess)), 4),
            "macro_f1": round(float(f1_score(truth, guess, average="macro")), 4)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()

    model = OnnxEmotionPredictor(ROOT / "ml/models/checkpoints/final/emotion.onnx",
                                 second_model_path=ROOT / "ml/models/pretrained/enet_b0_8_best_vgaf.onnx")
    labels = model.class_names
    x, y = load("test", labels)
    with ThreadPoolExecutor(8) as pool:
        parts = pool.map(lambda i: model.predict_batch(list(x[i : i + 64])), range(0, len(x), 64))
        guess = np.array([labels.index(r["raw_predicted_emotion"]) for part in parts for r in part])
    clean = unseen(x, load("train", labels)[0])
    metrics = {
        "labels": labels,
        "test": score(y, guess),
        "test_without_training_duplicates": score(y[clean], guess[clean]),
        "test_f1_per_class": dict(zip(labels, f1_score(y, guess, average=None).round(4).tolist())),
        "test_confusion": confusion_matrix(y, guess).tolist(),
    }
    print(json.dumps(metrics))
    if args.write:
        METRICS.write_text(json.dumps(metrics) + "\n", encoding="utf-8")
