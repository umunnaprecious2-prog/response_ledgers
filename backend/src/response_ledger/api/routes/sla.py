"""SLA monitoring routes.

No business logic in route handlers.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.api.dependencies import get_app_settings, get_db
from response_ledger.api.schemas import SlaBreachEntry, SlaStatusSummary
from response_ledger.config.settings import Settings
from response_ledger.sla.monitor import check_all_sla_status, get_breach_entries

router = APIRouter(prefix="/api/v1/sla", tags=["sla"])


@router.get("/status", response_model=SlaStatusSummary)
async def get_sla_status(
    session: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
) -> SlaStatusSummary:
    """Get current SLA status across all open tickets."""
    return await check_all_sla_status(session, settings)


@router.get("/breaches", response_model=list[SlaBreachEntry])
async def get_sla_breaches(
    include_warning: bool = Query(True),
    session: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
) -> list[SlaBreachEntry]:
    """Get tickets that have breached or are approaching SLA."""
    return await get_breach_entries(session, settings, include_warning=include_warning)
