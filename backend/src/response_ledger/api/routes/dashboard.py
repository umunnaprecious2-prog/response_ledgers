"""Dashboard endpoints — operational command center.

No business logic in route handlers.
"""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.api.dependencies import get_app_settings, get_db
from response_ledger.api.schemas import (
    DashboardMetrics,
    OverrideFeedEntry,
    PaginatedDecisionLog,
    PriorityHeatmap,
    ScoringEventResponse,
)
from response_ledger.config.settings import Settings
from response_ledger.models.database import AuditLog, OverrideRequest, ScoringEvent, Ticket
from response_ledger.sla.monitor import check_all_sla_status, get_ticket_count_by_priority

router = APIRouter(prefix="/api/v1/dashboard", tags=["dashboard"])


@router.get("/priority-heatmap", response_model=PriorityHeatmap)
async def get_priority_heatmap(
    session: AsyncSession = Depends(get_db),
) -> PriorityHeatmap:
    """Live priority distribution heatmap data."""
    counts = await get_ticket_count_by_priority(session)

    distribution = {
        "critical": counts.get("critical", 0),
        "high": counts.get("high", 0),
        "medium": counts.get("medium", 0),
        "low": counts.get("low", 0),
    }

    return PriorityHeatmap(
        distribution=distribution,
        total=sum(distribution.values()),
        timestamp=datetime.now(timezone.utc),
    )


@router.get("/override-feed", response_model=list[OverrideFeedEntry])
async def get_override_feed(
    limit: int = Query(20, ge=1, le=50),
    session: AsyncSession = Depends(get_db),
) -> list[OverrideFeedEntry]:
    """Recent override activity feed."""
    result = await session.execute(
        select(AuditLog)
        .where(AuditLog.event_type.in_(
            ["override_requested", "override_approved", "override_rejected"]
        ))
        .order_by(AuditLog.timestamp.desc())
        .limit(limit)
    )
    logs = result.scalars().all()

    entries: list[OverrideFeedEntry] = []
    for log in logs:
        meta = log.metadata_json or {}
        action_map = {
            "override_requested": "requested",
            "override_approved": "approved",
            "override_rejected": "rejected",
        }
        entries.append(
            OverrideFeedEntry(
                override_id=meta.get("override_id", ""),
                ticket_id=log.entity_id,
                action=action_map.get(log.event_type, log.event_type),
                previous_priority=meta.get("previous_priority"),
                new_priority=meta.get("requested_priority") or meta.get("new_priority"),
                actor=log.actor or "system",
                timestamp=log.timestamp,
            )
        )

    return entries


@router.get("/decision-log", response_model=PaginatedDecisionLog)
async def get_decision_log(
    ticket_id: str | None = None,
    from_timestamp: datetime | None = None,
    to_timestamp: datetime | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    session: AsyncSession = Depends(get_db),
) -> PaginatedDecisionLog:
    """Scoring decision log explorer."""
    query = select(ScoringEvent)

    if ticket_id:
        query = query.where(ScoringEvent.ticket_id == ticket_id)
    if from_timestamp:
        query = query.where(ScoringEvent.timestamp >= from_timestamp)
    if to_timestamp:
        query = query.where(ScoringEvent.timestamp <= to_timestamp)

    count_query = select(func.count()).select_from(query.subquery())
    total_result = await session.execute(count_query)
    total = total_result.scalar() or 0

    query = query.order_by(ScoringEvent.timestamp.desc())
    query = query.offset((page - 1) * page_size).limit(page_size)
    result = await session.execute(query)
    events = result.scalars().all()

    return PaginatedDecisionLog(
        items=[ScoringEventResponse.model_validate(e) for e in events],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/metrics", response_model=DashboardMetrics)
async def get_dashboard_metrics(
    session: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
) -> DashboardMetrics:
    """Aggregate operational metrics."""
    # Ticket counts by priority
    priority_counts = await get_ticket_count_by_priority(session)

    # Total scored
    scored_result = await session.execute(select(func.count(ScoringEvent.id)))
    total_scored = scored_result.scalar() or 0

    # Total overrides
    override_result = await session.execute(select(func.count(OverrideRequest.id)))
    total_overrides = override_result.scalar() or 0

    # Override approval rate
    approved_result = await session.execute(
        select(func.count(OverrideRequest.id)).where(OverrideRequest.status == "applied")
    )
    approved = approved_result.scalar() or 0
    approval_rate = approved / total_overrides if total_overrides > 0 else 0.0

    # AI fallback rate
    fallback_result = await session.execute(
        select(func.count(ScoringEvent.id)).where(
            ScoringEvent.ai_breakdown["fallback_used"].as_boolean().is_(True)
        )
    )
    fallback_count = fallback_result.scalar() or 0
    ai_fallback_rate = fallback_count / total_scored if total_scored > 0 else 0.0

    # SLA compliance
    sla_summary = await check_all_sla_status(session, settings)
    sla_compliance = (
        sla_summary.within_sla / sla_summary.total_open
        if sla_summary.total_open > 0
        else 1.0
    )

    # Average first response time
    avg_result = await session.execute(
        select(func.avg(
            func.julianday(Ticket.first_response_at) - func.julianday(Ticket.created_at)
        )).where(Ticket.first_response_at.isnot(None))
    )
    avg_days = avg_result.scalar()
    avg_minutes = (avg_days or 0.0) * 1440.0

    return DashboardMetrics(
        avg_first_response_minutes=round(avg_minutes, 2),
        total_tickets_scored=total_scored,
        total_overrides=total_overrides,
        override_approval_rate=round(approval_rate, 4),
        ai_fallback_rate=round(ai_fallback_rate, 4),
        sla_compliance_rate=round(sla_compliance, 4),
        tickets_by_priority=priority_counts,
    )
