"""Authentication routes.

Accepts Zendesk email, returns JWT.
No business logic here — just token issuance.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import structlog
from fastapi import APIRouter, Depends, HTTPException, status
from jose import jwt
from pydantic import BaseModel, EmailStr

from response_ledger.config.settings import Settings, get_settings

logger = structlog.get_logger()
router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


class LoginRequest(BaseModel):
    """Login request — accepts Zendesk agent email."""

    email: str


class LoginResponse(BaseModel):
    """Login response — returns JWT."""

    access_token: str
    token_type: str = "bearer"
    user_email: str


@router.post("/login", response_model=LoginResponse)
async def login(
    payload: LoginRequest,
    settings: Settings = Depends(get_settings),
) -> LoginResponse:
    """Authenticate with Zendesk email and receive a JWT."""
    email = payload.email.strip().lower()

    if not email or "@" not in email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Valid email address required",
        )

    # In development mode, accept any valid-looking email.
    # In production, validate against configured Zendesk email domain.
    if settings.environment != "development":
        zendesk_domain = settings.zendesk_email.split("@")[-1] if "@" in settings.zendesk_email else ""
        if zendesk_domain and not email.endswith(f"@{zendesk_domain}"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Email domain not authorized",
            )

    now = datetime.now(timezone.utc)
    token_data = {
        "sub": email,
        "iat": now,
        "exp": now + timedelta(minutes=settings.jwt_expiration_minutes),
    }

    access_token = jwt.encode(
        token_data,
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )

    logger.info("user_authenticated", email=email)

    return LoginResponse(
        access_token=access_token,
        user_email=email,
    )
