"""FastAPI application entry point.

Configures middleware, registers routes, and initializes database.
No business logic here.
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from collections.abc import AsyncGenerator
from typing import Any

import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from response_ledger.api.dependencies import set_session_factory
from response_ledger.api.routes.dashboard import router as dashboard_router
from response_ledger.api.routes.overrides import router as overrides_router
from response_ledger.api.routes.policies import router as policies_router
from response_ledger.api.routes.sla import router as sla_router
from response_ledger.api.routes.tickets import router as tickets_router
from response_ledger.api.routes.auth import router as auth_router
from response_ledger.api.routes.webhooks import router as webhooks_router
from response_ledger.api.schemas import HealthResponse
from response_ledger.config.settings import get_settings
from response_ledger.logging.structured import setup_logging
from response_ledger.models.database import init_db

logger = structlog.get_logger()


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application lifespan: startup and shutdown."""
    settings = get_settings()
    setup_logging(debug=settings.debug)

    logger.info(
        "application_starting",
        environment=settings.environment,
        version=settings.app_version,
    )

    # Initialize database
    session_factory = await init_db(settings.database_url)
    set_session_factory(session_factory)

    logger.info("database_initialized", url=settings.database_url.split("@")[-1])

    yield

    logger.info("application_shutting_down")


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        lifespan=lifespan,
    )

    # CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"] if settings.environment == "development" else [],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Health check
    @app.get("/health", response_model=HealthResponse, tags=["health"])
    async def health_check() -> HealthResponse:
        return HealthResponse(
            status="healthy",
            version=settings.app_version,
        )

    # Register routers
    app.include_router(auth_router)
    app.include_router(webhooks_router)
    app.include_router(tickets_router)
    app.include_router(overrides_router)
    app.include_router(policies_router)
    app.include_router(sla_router)
    app.include_router(dashboard_router)

    return app


app = create_app()
