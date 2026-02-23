"""Policy configuration and versioning routes.

No business logic in route handlers.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
import structlog

from response_ledger.api.dependencies import get_db
from response_ledger.api.schemas import PolicyCreateRequest, PolicyVersionResponse
from response_ledger.governance.policies import (
    PolicyError,
    activate_policy,
    create_policy,
    list_policies,
)

logger = structlog.get_logger()
router = APIRouter(prefix="/api/v1/policies", tags=["policies"])


@router.get("", response_model=list[PolicyVersionResponse])
async def list_policies_route(
    session: AsyncSession = Depends(get_db),
) -> list[PolicyVersionResponse]:
    """List all policy versions."""
    policies = await list_policies(session)
    return [PolicyVersionResponse.model_validate(p) for p in policies]


@router.post("", response_model=PolicyVersionResponse, status_code=status.HTTP_201_CREATED)
async def create_policy_route(
    body: PolicyCreateRequest,
    session: AsyncSession = Depends(get_db),
) -> PolicyVersionResponse:
    """Create a new policy version with rule weights."""
    try:
        policy = await create_policy(
            session=session,
            version=body.version,
            rule_weights=body.rule_weights,
            description=body.description,
            guardrail_config=body.guardrail_config.model_dump() if body.guardrail_config else None,
        )
        return PolicyVersionResponse.model_validate(policy)
    except PolicyError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        ) from exc


@router.post("/{policy_id}/activate", response_model=PolicyVersionResponse)
async def activate_policy_route(
    policy_id: str,
    session: AsyncSession = Depends(get_db),
) -> PolicyVersionResponse:
    """Activate a policy version."""
    try:
        policy = await activate_policy(session=session, policy_id=policy_id)
        return PolicyVersionResponse.model_validate(policy)
    except PolicyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)
        ) from exc
