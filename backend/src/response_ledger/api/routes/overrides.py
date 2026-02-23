"""Override governance routes.

No business logic in route handlers — all delegated to governance module.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
import structlog

from response_ledger.api.dependencies import get_db
from response_ledger.api.schemas import (
    OverrideApproval,
    OverrideRejection,
    OverrideRequestCreate,
    OverrideResponse,
    OverrideStatus,
    PaginatedOverrideList,
    PriorityLevel,
)
from response_ledger.governance.overrides import (
    OverrideError,
    approve_override,
    reject_override,
    request_override,
)
from response_ledger.models.database import OverrideRequest

logger = structlog.get_logger()
router = APIRouter(prefix="/api/v1/overrides", tags=["overrides"])


@router.post("", response_model=OverrideResponse, status_code=status.HTTP_201_CREATED)
async def create_override(
    body: OverrideRequestCreate,
    session: AsyncSession = Depends(get_db),
) -> OverrideResponse:
    """Request a priority override."""
    try:
        override = await request_override(
            session=session,
            ticket_id=body.ticket_id,
            requested_priority=body.requested_priority,
            justification=body.justification,
            requested_by=body.requested_by,
        )
        return OverrideResponse.model_validate(override)
    except OverrideError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.get("", response_model=PaginatedOverrideList)
async def list_overrides(
    override_status: OverrideStatus | None = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    session: AsyncSession = Depends(get_db),
) -> PaginatedOverrideList:
    """List override requests with filtering."""
    query = select(OverrideRequest)
    if override_status:
        query = query.where(OverrideRequest.status == override_status.value)

    count_query = select(func.count()).select_from(query.subquery())
    total_result = await session.execute(count_query)
    total = total_result.scalar() or 0

    query = query.offset((page - 1) * page_size).limit(page_size)
    query = query.order_by(OverrideRequest.created_at.desc())
    result = await session.execute(query)
    overrides = result.scalars().all()

    return PaginatedOverrideList(
        items=[OverrideResponse.model_validate(o) for o in overrides],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("/{override_id}/approve", response_model=OverrideResponse)
async def approve_override_route(
    override_id: str,
    body: OverrideApproval,
    session: AsyncSession = Depends(get_db),
) -> OverrideResponse:
    """Supervisor approves a pending override."""
    try:
        override = await approve_override(
            session=session,
            override_id=override_id,
            approved_by=body.approved_by,
        )
        return OverrideResponse.model_validate(override)
    except OverrideError as exc:
        detail = str(exc)
        if "not found" in detail.lower():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail=detail
            ) from exc
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail) from exc


@router.post("/{override_id}/reject", response_model=OverrideResponse)
async def reject_override_route(
    override_id: str,
    body: OverrideRejection,
    session: AsyncSession = Depends(get_db),
) -> OverrideResponse:
    """Supervisor rejects a pending override."""
    try:
        override = await reject_override(
            session=session,
            override_id=override_id,
            rejected_by=body.rejected_by,
            reason=body.reason,
        )
        return OverrideResponse.model_validate(override)
    except OverrideError as exc:
        detail = str(exc)
        if "not found" in detail.lower():
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail=detail
            ) from exc
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail) from exc
