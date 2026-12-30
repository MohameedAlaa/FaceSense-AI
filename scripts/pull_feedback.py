"""
Download the feedback an administrator approved from the hosted database, ready for retraining.

    python scripts/pull_feedback.py
    python -m ml.training.retrain --feedback-dir outputs/feedback_hosted

Reads DATABASE_URL and JWT_SECRET_KEY from .env, like the API. Only reads from the database.
"""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select
from sqlalchemy.orm import undefer

import backend.app.models.user  # noqa: F401  (the feedback model refers to it)
from backend.app.core.config import WORKSPACE_ROOT
from backend.app.db.session import get_session_factory
from backend.app.models.feedback import FeedbackRecord


def pull(session, out: Path) -> int:
    images = out / "images"
    images.mkdir(parents=True, exist_ok=True)
    records = session.scalars(
        select(FeedbackRecord)
        .options(undefer(FeedbackRecord.image_data))
        .where(FeedbackRecord.review_status == "approved", FeedbackRecord.image_data.is_not(None))
        .order_by(FeedbackRecord.id)
    ).all()
    with open(out / "feedback_records.jsonl", "w", encoding="utf-8") as log:
        for record in records:
            path = images / f"{record.feedback_id}.jpg"
            path.write_bytes(record.image_data)
            log.write(json.dumps({**record.to_dict(), "image_path": str(path)}, ensure_ascii=False) + "\n")
    return len(records)


if __name__ == "__main__":
    factory = get_session_factory()
    if factory is None:
        sys.exit("DATABASE_URL is not set.")
    target = WORKSPACE_ROOT / "outputs" / "feedback_hosted"
    with factory() as db:
        print(f"{pull(db, target)} approved records saved to {target}")
