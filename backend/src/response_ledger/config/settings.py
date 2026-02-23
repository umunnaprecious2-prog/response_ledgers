"""Application settings loaded from environment variables."""

from __future__ import annotations

import secrets
from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration. All values loaded from environment."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",  # Ignore extra fields from .env
    )

    # Application
    app_name: str = "Response Ledger"
    app_version: str = "1.0.0"
    environment: Literal["development", "staging", "production"] = "development"
    debug: bool = False

    # Database
    database_url: str = "sqlite+aiosqlite:///./response_ledger.db"

    # Redis / Celery
    redis_url: str = "redis://localhost:6379/0"
    celery_broker_url: str = "redis://localhost:6379/1"
    celery_result_backend: str = "redis://localhost:6379/2"

    # OpenAI
    openai_api_key: str = Field(description="OpenAI API key for AI classification")
    openai_model: str = "gpt-4o-mini"

    # Zendesk
    zendesk_subdomain: str = Field(description="Zendesk account subdomain")
    zendesk_email: str = Field(description="Zendesk agent email")
    zendesk_api_token: str = Field(description="Zendesk API token")

    # JWT
    jwt_secret: str = Field(default_factory=lambda: secrets.token_hex(64))
    jwt_algorithm: str = "HS256"
    jwt_expiration_minutes: int = 60

    # Scoring bounds
    ai_adjustment_cap: float = 0.3
    state_multiplier_max: float = 1.5
    state_window_days: int = 30

    # SLA thresholds (in minutes)
    sla_critical_minutes: int = 30
    sla_high_minutes: int = 120
    sla_medium_minutes: int = 480
    sla_low_minutes: int = 1440
    sla_pre_breach_warning_pct: float = 0.75

    # Retry
    zendesk_max_retries: int = 5
    zendesk_retry_base_delay: float = 1.0


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""
    import structlog

    settings = Settings()  # type: ignore[call-arg]
    logger = structlog.get_logger()
    if settings.jwt_secret and len(settings.jwt_secret) == 128:
        logger.warning("jwt_secret_auto_generated", message="JWT_SECRET not set; auto-generated.")
    return settings
