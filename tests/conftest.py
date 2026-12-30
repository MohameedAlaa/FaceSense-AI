"""The dataset and the PyTorch checkpoint are not in the repository, so a fresh clone skips the tests that need them."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MISSING = [
    str(path.relative_to(ROOT))
    for path in (ROOT / "Data(FER2013)" / "test", ROOT / "ml" / "models" / "checkpoints" / "final" / "best_model.pt")
    if not path.exists()
]

if MISSING:
    collect_ignore = [
        "test_data_pipeline.py", "test_detection_webcam.py", "test_feedback.py",
        "test_image_inference_feedback.py", "test_inference.py", "test_retraining.py",
    ]


def pytest_report_header():
    return f"ML tests skipped, missing: {', '.join(MISSING)}" if MISSING else None
