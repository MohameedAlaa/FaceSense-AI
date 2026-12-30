from typing import Optional
from pathlib import Path
from fastapi import APIRouter, Depends, Request, HTTPException, Query, Path as FPath, status
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from backend.app.db.session import get_db, require_db
from backend.app.models.user import User
from backend.app.core.dependencies import get_current_active_user, get_optional_current_user, require_admin
from backend.app.core.rate_limit import rate_limit_feedback
from backend.app.schemas.feedback import (
    FeedbackCreateRequest,
    FeedbackCreateResponse,
    FeedbackHistoryResponse,
    FeedbackStatsResponse,
    FeedbackReviewOverviewResponse,
    FeedbackReviewListResponse,
    FeedbackReviewDecisionRequest,
    FeedbackReviewDecisionResponse,
)
from backend.app.services.feedback_service import feedback_service
from backend.app.core.config import settings

router = APIRouter()

MAX_FEEDBACK_REQUEST_BYTES = 4 * 1024 * 1024  # 4 MB payload guard
VALID_FER2013_EMOTIONS = {"angry", "disgust", "fear", "happy", "neutral", "sad", "surprise"}


def _local_image(name: str) -> Optional[Path]:
    base = (settings.FEEDBACK_DIR / "images").resolve()
    path = (base / name).resolve()
    return path if path.parent == base and path.is_file() else None


def _attach_image_urls(items: list) -> None:
    for item in items:
        # Stored paths may come from Windows or Linux
        name = str(item.get("image_path") or "").replace("\\", "/").split("/")[-1]
        available = name and (item.get("has_image") or _local_image(name))
        item["image_url"] = f"{settings.API_V1_STR}/feedback/images/{name}" if available else None
        # Server paths are of no use to a client
        item["image_path"] = name or None


def verify_feedback_payload_size(request: Request) -> None:
    """Rejects incoming feedback requests exceeding maximum allowed body size before parsing."""
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            length = int(content_length)
            if length > MAX_FEEDBACK_REQUEST_BYTES:
                raise HTTPException(
                    status_code=413,
                    detail=f"Feedback payload too large. Maximum size is {MAX_FEEDBACK_REQUEST_BYTES // (1024 * 1024)}MB.",
                )
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid Content-Length header.")


@router.post(
    "",
    response_model=FeedbackCreateResponse,
    status_code=201,
    tags=["Feedback"],
    dependencies=[Depends(rate_limit_feedback), Depends(verify_feedback_payload_size)],
)
def submit_feedback(
    request: FeedbackCreateRequest,
    db: Optional[Session] = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> FeedbackCreateResponse:
    """
    Submits user feedback (correct, incorrect, or uncertain) for model predictions,
    persisting to the database, or to a local JSONL log when no database is configured.
    """
    user_id = current_user.id if current_user else None
    return feedback_service.create_feedback(request, db=db, user_id=user_id)


@router.get("/stats", response_model=FeedbackStatsResponse, tags=["Feedback"], dependencies=[Depends(require_admin)])
def get_feedback_stats(
    db: Optional[Session] = Depends(get_db),
) -> FeedbackStatsResponse:
    """
    Returns aggregate feedback metrics, totals by feedback state, and class breakdowns.
    Uses database when available, with automatic JSONL fallback.
    """
    return feedback_service.get_stats(db=db)


@router.get(
    "/review/overview",
    response_model=FeedbackReviewOverviewResponse,
    tags=["Feedback Review"],
    dependencies=[Depends(require_admin)],
)
def get_feedback_review_overview(
    db: Optional[Session] = Depends(get_db),
) -> FeedbackReviewOverviewResponse:
    """
    Admin-only: Returns feedback counts grouped by the 7 FER2013 emotions,
    categorized by review status (pending, approved, rejected).
    """
    data = feedback_service.get_review_overview(db=db)
    return FeedbackReviewOverviewResponse(**data)


@router.get(
    "/review/emotion/{emotion}",
    response_model=FeedbackReviewListResponse,
    tags=["Feedback Review"],
    dependencies=[Depends(require_admin)],
)
def get_feedback_review_by_emotion(
    emotion: str = FPath(..., description="One of the 7 FER2013 emotion classes or 'all'"),
    status: Optional[str] = Query(None, description="Optional status filter: pending, approved, rejected, or all"),
    source: Optional[str] = Query(None, description="Optional source filter: upload, camera, live_snapshot, or all"),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
    db: Optional[Session] = Depends(get_db),
) -> FeedbackReviewListResponse:
    """
    Admin-only: Lists submitted feedback items for a specific emotion class or across all classes,
    with optional filtering by review status and ingestion source.
    """
    emo_clean = emotion.strip().lower()
    if emo_clean not in VALID_FER2013_EMOTIONS and emo_clean != "all":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY if hasattr(status, "HTTP_422_UNPROCESSABLE_ENTITY") else 422,
            detail=f"Invalid emotion '{emotion}'. Must be one of {sorted(VALID_FER2013_EMOTIONS)} or 'all'.",
        )

    if status:
        st_clean = status.strip().lower()
        if st_clean not in {"pending", "approved", "rejected", "all"}:
            raise HTTPException(
                status_code=422,
                detail="Invalid status filter. Must be one of: pending, approved, rejected, all.",
            )

    if source:
        src_clean = source.strip().lower()
        if src_clean not in {"upload", "camera", "live_snapshot", "all"}:
            raise HTTPException(
                status_code=422,
                detail="Invalid source filter. Must be one of: upload, camera, live_snapshot, all.",
            )

    result = feedback_service.list_review_feedback(
        emotion=emo_clean,
        status_filter=status,
        source_filter=source,
        limit=limit,
        offset=offset,
        db=db,
    )

    _attach_image_urls(result["items"])
    return FeedbackReviewListResponse(**result)


@router.patch(
    "/review/{feedback_id}/decision",
    response_model=FeedbackReviewDecisionResponse,
    tags=["Feedback Review"],
)
def update_feedback_decision(
    feedback_id: str = FPath(..., description="ID of feedback record to review"),
    request: FeedbackReviewDecisionRequest = ...,
    db: Optional[Session] = Depends(get_db),
    admin_user: User = Depends(require_admin),
) -> FeedbackReviewDecisionResponse:
    """
    Admin-only: Authoritatively approves or rejects a feedback record.
    The final training label is set by the admin (or resolved from user correction if accepted).
    """
    record = feedback_service.get_by_feedback_id(feedback_id, db=db)
    if not record:
        raise HTTPException(status_code=404, detail=f"Feedback record '{feedback_id}' not found.")

    res = feedback_service.update_review_decision(
        feedback_id=feedback_id,
        decision=request.decision,
        final_label=request.final_label,
        reviewer_id=admin_user.id,
        db=db,
    )
    return FeedbackReviewDecisionResponse(**res)


@router.get("/images/{image_name}", tags=["Feedback Review"])
def get_feedback_image(
    image_name: str = FPath(..., description="Filename of stored feedback crop"),
    db: Optional[Session] = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """
    Serves a stored face crop to administrators and to the user who saved it.
    Guards against path traversal attacks.
    """
    if ".." in image_name or "/" in image_name or "\\" in image_name:
        raise HTTPException(status_code=400, detail="Invalid image filename.")

    record = feedback_service.get_by_image_name(image_name, db)
    if user.role != "admin" and (record is None or record.user_id != user.id):
        raise HTTPException(status_code=403, detail="Not enough privileges")

    if record is not None and record.image_data:
        return Response(record.image_data, media_type="image/jpeg")

    # Records from before crops moved into the database still have their file
    img_path = _local_image(image_name)
    if img_path is None:
        raise HTTPException(status_code=404, detail="Image not found.")
    return FileResponse(path=img_path, media_type="image/jpeg")


@router.delete("/{feedback_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["Feedback"])
def delete_my_feedback(
    feedback_id: str,
    db: Session = Depends(require_db),
    user: User = Depends(get_current_active_user),
) -> None:
    """Deletes one of the signed-in user's own labels, with its face crop."""
    if not feedback_service.delete_for_user(feedback_id, user.id, db):
        raise HTTPException(status_code=404, detail="That label no longer exists.")


@router.get("/mine", response_model=FeedbackHistoryResponse, tags=["Feedback"])
def get_my_feedback(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(require_db),
    user: User = Depends(get_current_active_user),
) -> FeedbackHistoryResponse:
    """The signed-in user's own saved readings, newest first."""
    result = feedback_service.list_for_user(user.id, limit, offset, db)
    _attach_image_urls(result["items"])
    return FeedbackHistoryResponse(**result)
