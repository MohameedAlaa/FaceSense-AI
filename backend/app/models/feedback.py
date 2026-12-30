"""
FeedbackRecord ORM Model.
Maps to the 'feedback' table in PostgreSQL.
"""

from datetime import datetime, timezone
from typing import Any, Dict, Optional
from sqlalchemy import DateTime, Float, Integer, JSON, LargeBinary, String, Text, func, ForeignKey
from sqlalchemy.orm import Mapped, column_property, mapped_column, relationship

from backend.app.db.base import Base


class FeedbackRecord(Base):
    """
    Persistent feedback record model.
    Stores emotion prediction feedback, user corrections, confidence, image references,
    and associated metadata.
    """
    __tablename__ = "feedback"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    feedback_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    state: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    predicted_emotion: Mapped[str] = mapped_column(String(30), index=True, nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    corrected_emotion: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    image_path: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    bounding_box: Mapped[Optional[Any]] = mapped_column(JSON, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    model_version: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    extra_metadata: Mapped[Optional[Dict[str, Any]]] = mapped_column("metadata", JSON, nullable=True)
    # Review / Human-in-the-loop fields
    review_status: Mapped[str] = mapped_column(String(20), default="pending", server_default="pending", index=True, nullable=False)
    final_label: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    reviewed_by_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    # Ingestion source ('upload', 'camera', 'live_snapshot') & detected face index
    source: Mapped[str] = mapped_column(String(30), default="upload", server_default="upload", index=True, nullable=False)
    face_index: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    # Face crop as JPEG. Deferred: listings only need to know whether there is one.
    image_data: Mapped[Optional[bytes]] = mapped_column(LargeBinary, nullable=True, deferred=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
        nullable=False,
    )

    user = relationship("User", back_populates="feedback_records", foreign_keys=[user_id])
    reviewer = relationship("User", foreign_keys=[reviewed_by_id])

    def to_dict(self) -> Dict[str, Any]:
        """Convert ORM record into dictionary representation."""
        return {
            "id": self.id,
            "feedback_id": self.feedback_id,
            "user_id": self.user_id,
            "state": self.state,
            "predicted_emotion": self.predicted_emotion,
            "confidence": self.confidence,
            "corrected_emotion": self.corrected_emotion,
            "image_path": self.image_path,
            "has_image": self.has_image,
            "bounding_box": self.bounding_box,
            "notes": self.notes,
            "model_version": self.model_version,
            "metadata": self.extra_metadata,
            "review_status": self.review_status,
            "final_label": self.final_label,
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
            "reviewed_by_id": self.reviewed_by_id,
            "source": self.source,
            "face_index": self.face_index,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


FeedbackRecord.has_image = column_property(FeedbackRecord.image_data.is_not(None))
