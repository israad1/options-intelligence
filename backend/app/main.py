from __future__ import annotations

import logging

import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.api.v1.router import api_router
from app.api.v1.ws import ws_router
from app.core.config import settings
from app.core.database import create_db_and_tables

# ── Logging ──────────────────────────────────────────────────────────────────
structlog.configure(
    wrapper_class=structlog.make_filtering_bound_logger(
        logging.DEBUG if not settings.is_production else logging.INFO
    ),
)
logger = structlog.get_logger()

# ── App ───────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="Options Intelligence API",
    description="AI-powered options trading decision platform",
    version="0.1.0",
    docs_url="/api/docs" if not settings.is_production else None,
    redoc_url="/api/redoc" if not settings.is_production else None,
    openapi_url="/api/openapi.json" if not settings.is_production else None,
)

# ── Middleware ────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(GZipMiddleware, minimum_size=1000)

# ── Routes ────────────────────────────────────────────────────────────────────
app.include_router(api_router, prefix=settings.API_V1_PREFIX)
app.include_router(ws_router, prefix="/api/v1/ws", tags=["websockets"])


@app.on_event("startup")
async def on_startup() -> None:
    logger.info("starting options intelligence api", env=settings.APP_ENV)
    if not settings.is_production:
        create_db_and_tables()
        logger.info("database tables created/verified")


@app.get("/health", tags=["health"])
def health_check() -> dict:
    return {"status": "ok", "env": settings.APP_ENV}
