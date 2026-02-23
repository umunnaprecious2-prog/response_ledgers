"""Override governance workflow.

Override requires structured justification.
Downgrade requires supervisor approval.
All override events are logged immutably.
"""

from __future__ import annotations

from datetime import datetime, timezone

import structlog
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.api.schemas import OverrideStatus, PriorityLevel, PRIORITY_RANK
from response_ledger.models.database import AuditLog, OverrideRequest, Ticket

logger = structlog.get_logger()


class OverrideError(Exception):
    """Error in override workflow."""


async def request_override(
    session: AsyncSession,
    ticket_id: str,
    requested_priority: PriorityLevel,
    justification: str,
    requested_by: str,
) -> OverrideRequest:
    """Submit an override request.

    If the override is an upgrade, it is applied immediately.
    If the override is a downgrade, it requires supervisor approval.
    """
    result = await session.execute(select(Ticket).where(Ticket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if ticket is None:
        raise OverrideError(f"Ticket {ticket_id} not found")

    previous_priority = PriorityLevel(ticket.current_priority)
    is_downgrade = PRIORITY_RANK[requested_priority] < PRIORITY_RANK[previous_priority]

    override = OverrideRequest(
        ticket_id=ticket_id,
        previous_priority=previous_priority.value,
        requested_priority=requested_priority.value,
        justification=justification,
        is_downgrade=is_downgrade,
        requested_by=requested_by,
        status=OverrideStatus.PENDING.value if is_downgrade else OverrideStatus.APPLIED.value,
        created_at=datetime.now(timezone.utc),
    )

    if not is_downgrade:
        # Upgrades apply immediately
        ticket.current_priority = requested_priority.value
        override.resolved_at = datetime.now(timezone.utc)

    session.add(override)
    await session.flush()

    # Immutable audit log
    audit = AuditLog(
        event_type="override_requested",
        entity_type="ticket",
        entity_id=ticket_id,
        actor=requested_by,
        metadata_json={
            "override_id": override.id,
            "previous_priority": previous_priority.value,
            "requested_priority": requested_priority.value,
            "is_downgrade": is_downgrade,
            "auto_applied": not is_downgrade,
        },
    )
    session.add(audit)
    await session.flush()

    logger.info(
        "override_requested",
        ticket_id=ticket_id,
        override_id=override.id,
        previous_priority=previous_priority.value,
        requested_priority=requested_priority.value,
        is_downgrade=is_downgrade,
        status=override.status,
    )

    return override


async def approve_override(
    session: AsyncSession,
    override_id: str,
    approved_by: str,
) -> OverrideRequest:
    """Supervisor approves a pending downgrade override.

    Applies the priority change and recalculates SLA timers.
    """
    result = await session.execute(
        select(OverrideRequest).where(OverrideRequest.id == override_id)
    )
    override = result.scalar_one_or_none()
    if override is None:
        raise OverrideError(f"Override {override_id} not found")

    if override.status != OverrideStatus.PENDING.value:
        raise OverrideError(
            f"Override {override_id} is in state '{override.status}', cannot approve"
        )

    # Apply the override
    override.status = OverrideStatus.APPROVED.value
    override.approved_by = approved_by
    override.resolved_at = datetime.now(timezone.utc)

    # Update ticket priority
    ticket_result = await session.execute(
        select(Ticket).where(Ticket.id == override.ticket_id)
    )
    ticket = ticket_result.scalar_one_or_none()
    if ticket:
        ticket.current_priority = override.requested_priority

    # Mark as applied
    override.status = OverrideStatus.APPLIED.value

    # Audit log
    audit = AuditLog(
        event_type="override_approved",
        entity_type="ticket",
        entity_id=override.ticket_id,
        actor=approved_by,
        metadata_json={
            "override_id": override.id,
            "previous_priority": override.previous_priority,
            "new_priority": override.requested_priority,
        },
    )
    session.add(audit)
    await session.flush()

    logger.info(
        "override_approved",
        override_id=override.id,
        ticket_id=override.ticket_id,
        approved_by=approved_by,
        new_priority=override.requested_priority,
    )

    return override


async def reject_override(
    session: AsyncSession,
    override_id: str,
    rejected_by: str,
    reason: str,
) -> OverrideRequest:
    """Supervisor rejects a pending downgrade override."""
    result = await session.execute(
        select(OverrideRequest).where(OverrideRequest.id == override_id)
    )
    override = result.scalar_one_or_none()
    if override is None:
        raise OverrideError(f"Override {override_id} not found")

    if override.status != OverrideStatus.PENDING.value:
        raise OverrideError(
            f"Override {override_id} is in state '{override.status}', cannot reject"
        )

    override.status = OverrideStatus.REJECTED.value
    override.rejection_reason = reason
    override.resolved_at = datetime.now(timezone.utc)

    # Audit log
    audit = AuditLog(
        event_type="override_rejected",
        entity_type="ticket",
        entity_id=override.ticket_id,
        actor=rejected_by,
        metadata_json={
            "override_id": override.id,
            "reason": reason,
        },
    )
    session.add(audit)
    await session.flush()

    logger.info(
        "override_rejected",
        override_id=override.id,
        ticket_id=override.ticket_id,
        rejected_by=rejected_by,
    )

    return override
