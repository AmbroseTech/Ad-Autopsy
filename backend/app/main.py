"""AdAutopsy FastAPI application entrypoint."""

from __future__ import annotations

import time
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.v1 import analyses, auth, billing, creatives, performance, reports, studio, workspaces
from app.core.config import get_settings
from app.core.database import Base, engine
from app.core.middleware import RateLimitMiddleware, SecurityHeadersMiddleware

settings = get_settings()
START_TIME = time.time()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.ensure_directories()
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="AdAutopsy API",
    version=settings.APP_VERSION,
    description="AI-powered advertising intelligence and creative optimization platform.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware)

settings.ensure_directories()
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

prefix = settings.API_V1_PREFIX
app.include_router(auth.router, prefix=prefix)
app.include_router(workspaces.router, prefix=prefix)
app.include_router(creatives.router, prefix=prefix)
app.include_router(analyses.router, prefix=prefix)
app.include_router(studio.router, prefix=prefix)
app.include_router(performance.router, prefix=prefix)
app.include_router(reports.router, prefix=prefix)
app.include_router(billing.router, prefix=prefix)


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.APP_ENV,
        "uptime_seconds": round(time.time() - START_TIME, 1),
    }


@app.get("/metrics", tags=["System"])
def metrics():
    return {
        "uptime_seconds": round(time.time() - START_TIME, 1),
        "app_version": settings.APP_VERSION,
    }
