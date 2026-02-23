"""SLA monitoring, breach detection, and alerting.

Tracks first response time against priority-based SLA targets.
Triggers pre-breach warnings and exposes metrics to the dashboard.
"""

from __future__ import annotations

from datetime import datetime, timezone

import structlog
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.api.schemas import PriorityLevel, SlaBreachEntry, SlaStatus, SlaStatusSummary
from response_ledger.config.settings import Settings
from response_ledger.models.database import Ticket

logger = structlog.get_logger()


def get_sla_target_minutes(priority: PriorityLevel, settings: Settings) -> int:
    """Get the SLA target in minutes for a given priority level."""
    targets: dict[PriorityLevel, int] = {
        PriorityLevel.CRITICAL: settings.sla_critical_minutes,
        PriorityLevel.HIGH: settings.sla_high_minutes,
        PriorityLevel.MEDIUM: settings.sla_medium_minutes,
        PriorityLevel.LOW: settings.sla_low_minutes,
    }
    return targets.get(priority, settings.sla_medium_minutes)


def compute_sla_status(
    ticket: Ticket,
    settings: Settings,
    now: datetime | None = None,
) -> SlaBreachEntry:
    """Compute the SLA status for a single ticket."""
    now = now or datetime.now(timezone.utc)
    priority = PriorityLevel(ticket.current_priority)
    target_minutes = get_sla_target_minutes(priority, settings)

    created_at = ticket.created_at.replace(tzinfo=timezone.utc) if ticket.created_at.tzinfo is None else ticket.created_at

    if ticket.first_response_at is not None:
        first_resp = ticket.first_response_at
        if first_resp.tzinfo is None:
            first_resp = first_resp.replace(tzinfo=timezone.utc)
        elapsed = (first_resp - created_at).total_seconds() / 60.0
    else:
        elapsed = (now - created_at).total_seconds() / 60.0

    remaining = target_minutes - elapsed

    if elapsed >= target_minutes:
        status = SlaStatus.BREACHED
    elif elapsed >= target_minutes * settings.sla_pre_breach_warning_pct:
        status = SlaStatus.WARNING
    else:
        status = SlaStatus.WITHIN

    return SlaBreachEntry(
        ticket_id=ticket.id,
        priority=priority,
        sla_target_minutes=target_minutes,
        elapsed_minutes=round(elapsed, 2),
        remaining_minutes=round(max(0.0, remaining), 2),
        status=status,
        first_response_at=ticket.first_response_at,
    )


async def check_all_sla_status(
    session: AsyncSession,
    settings: Settings,
) -> SlaStatusSummary:
    """Check SLA status across all open tickets."""
    result = await session.execute(
        select(Ticket).where(Ticket.status.in_(["open", "pending"]))
    )
    tickets = result.scalars().all()

    within = 0
    warning = 0
    breached = 0

    for ticket in tickets:
        entry = compute_sla_status(ticket, settings)
        if entry.status == SlaStatus.WITHIN:
            within += 1
        elif entry.status == SlaStatus.WARNING:
            warning += 1
        else:
            breached += 1

    total = len(tickets)
    breach_rate = breached / total if total > 0 else 0.0

    if breached > 0:
        logger.warning(
            "sla_breaches_detected",
            total_open=total,
            breached=breached,
            breach_rate=round(breach_rate, 4),
        )

    return SlaStatusSummary(
        total_open=total,
        within_sla=within,
        warning=warning,
        breached=breached,
        breach_rate=round(breach_rate, 4),
    )


async def get_breach_entries(
    session: AsyncSession,
    settings: Settings,
    include_warning: bool = True,
) -> list[SlaBreachEntry]:
    """Get tickets that have breached or are approaching SLA."""
    result = await session.execute(
        select(Ticket).where(Ticket.status.in_(["open", "pending"]))
    )
    tickets = result.scalars().all()

    entries: list[SlaBreachEntry] = []
    for ticket in tickets:
        entry = compute_sla_status(ticket, settings)
        if entry.status == SlaStatus.BREACHED:
            entries.append(entry)
        elif include_warning and entry.status == SlaStatus.WARNING:
            entries.append(entry)

    # Sort by most urgent (highest elapsed, least remaining)
    entries.sort(key=lambda e: e.remaining_minutes)
    return entries


async def get_ticket_count_by_priority(
    session: AsyncSession,
) -> dict[str, int]:
    """Get count of open tickets by priority level."""
    result = await session.execute(
        select(Ticket.current_priority, func.count(Ticket.id))
        .where(Ticket.status.in_(["open", "pending"]))
        .group_by(Ticket.current_priority)
    )
    return {row[0]: row[1] for row in result.all()}
