import logging
from typing import Optional
from fastapi import FastAPI, Depends, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from backend.app.db.session import get_db, check_db_connection

from backend.app.api.v1.api import api_router
from backend.app.core.body_limit import BodySizeLimit
from backend.app.core.config import settings
from backend.app.schemas.common import HealthResponse
from backend.app.services.prediction_service import (
    ImageDecodeError,
    NoFaceDetectedError,
    BackendError,
    ServerBusyError,
)

logger = logging.getLogger(__name__)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=settings.DESCRIPTION,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
)

# The largest photo plus the form around it
MAX_BODY_BYTES = (settings.MAX_IMAGE_UPLOAD_MB + 1) * 1024 * 1024
app.add_middleware(BodySizeLimit, max_bytes=MAX_BODY_BYTES)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_cors_origins,
    allow_credentials=settings.CORS_ALLOW_CREDENTIALS,
    allow_methods=settings.CORS_ALLOW_METHODS,
    allow_headers=settings.CORS_ALLOW_HEADERS,
)


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return response


app.add_middleware(SecurityHeadersMiddleware)


# Exception Handlers
@app.exception_handler(ImageDecodeError)
async def image_decode_exception_handler(request: Request, exc: ImageDecodeError):
    return JSONResponse(
        status_code=400,
        content={"error": "ImageDecodeError", "detail": str(exc)},
    )


@app.exception_handler(NoFaceDetectedError)
async def no_face_exception_handler(request: Request, exc: NoFaceDetectedError):
    return JSONResponse(
        status_code=422,
        content={"error": "NoFaceDetectedError", "detail": str(exc)},
    )


@app.exception_handler(ServerBusyError)
async def server_busy_exception_handler(request: Request, exc: ServerBusyError):
    return JSONResponse(
        status_code=503,
        content={"error": "ServerBusyError", "detail": str(exc)},
        headers={"Retry-After": "5"},
    )


@app.exception_handler(BackendError)
async def generic_backend_exception_handler(request: Request, exc: BackendError):
    return JSONResponse(
        status_code=500,
        content={"error": "BackendError", "detail": str(exc)},
    )


@app.exception_handler(SQLAlchemyError)
async def database_exception_handler(request: Request, exc: SQLAlchemyError):
    logger.error("Database error on %s: %s", request.url.path, type(exc).__name__)
    return JSONResponse(
        status_code=503,
        content={"error": "DatabaseUnavailable", "detail": "The database is not responding. Try again in a minute."},
    )


# Root Health Check
@app.get("/health", response_model=HealthResponse, tags=["Health"])
def root_health(db: Optional[Session] = Depends(get_db)) -> HealthResponse:
    db_status = "not_configured"
    if settings.DATABASE_URL and settings.DATABASE_URL.strip():
        db_status = "connected" if check_db_connection(db) else "disconnected"

    return HealthResponse(
        status="ok",
        service=settings.PROJECT_NAME,
        version=settings.VERSION,
        database=db_status,
        commit=settings.COMMIT,
    )


# Include API v1 Router
app.include_router(api_router, prefix=settings.API_V1_STR)
