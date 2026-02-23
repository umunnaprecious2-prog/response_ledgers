"""State engine for rolling window metrics and bounded multipliers.

State influences scoring only through defined multipliers.
Customer state and system state are tracked separately.
Rolling 30-day window with decay beyond the window.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

import structlog
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.models.database import CustomerState, SystemState

logger = structlog.get_logger()

# Decay constant: beyond 30 days, multipliers decay exponentially
DECAY_HALF_LIFE_DAYS: float = 15.0


@dataclass(frozen=True)
class StateMultiplierResult:
    """Result of state multiplier computation."""

    customer_multiplier: float
    system_multiplier: float
    combined: float

    def as_dict(self) -> dict[str, float]:
        """Convert to dictionary for scoring event storage."""
        return {
            "customer_multiplier": round(self.customer_multiplier, 4),
            "system_multiplier": round(self.system_multiplier, 4),
            "combined": round(self.combined, 4),
        }


def _compute_decay(days_since_last: float) -> float:
    """Apply exponential decay for metrics beyond the 30-day window.

    Returns a multiplier between 0 and 1. Within 30 days returns 1.0.
    Beyond 30 days, decays exponentially with a half-life.
    """
    window_days = 30.0
    if days_since_last <= window_days:
        return 1.0
    excess = days_since_last - window_days
    return math.exp(-0.693 * excess / DECAY_HALF_LIFE_DAYS)


def compute_customer_multiplier(
    complaint_count_30d: int,
    escalation_count_30d: int,
    last_complaint_at: datetime | None,
    max_multiplier: float = 1.5,
) -> float:
    """Compute customer state multiplier from rolling window metrics.

    The multiplier increases with complaint frequency and escalation history,
    bounded by max_multiplier to prevent runaway scoring.
    """
    base = 1.0

    # Complaint frequency factor: each complaint adds 0.05, capped contribution
    complaint_factor = min(0.3, complaint_count_30d * 0.05)

    # Escalation factor: escalations add 0.1 each, capped
    escalation_factor = min(0.2, escalation_count_30d * 0.1)

    raw_multiplier = base + complaint_factor + escalation_factor

    # Apply decay if last complaint is beyond window
    if last_complaint_at is not None:
        now = datetime.now(timezone.utc)
        days_since = (now - last_complaint_at.replace(tzinfo=timezone.utc)).total_seconds() / 86400
        decay = _compute_decay(days_since)
        # Only decay the excess above 1.0
        excess = (raw_multiplier - 1.0) * decay
        raw_multiplier = 1.0 + excess

    return min(raw_multiplier, max_multiplier)


def compute_system_multiplier(
    open_ticket_ratio: float = 0.0,
    breach_rate: float = 0.0,
    max_multiplier: float = 1.5,
) -> float:
    """Compute system state multiplier from operational metrics.

    Higher system load increases urgency across the board.
    """
    base = 1.0

    # High open ticket ratio increases multiplier
    load_factor = min(0.25, open_ticket_ratio * 0.5)

    # High breach rate increases urgency
    breach_factor = min(0.25, breach_rate * 0.5)

    raw_multiplier = base + load_factor + breach_factor

    return min(raw_multiplier, max_multiplier)


async def get_customer_state(
    session: AsyncSession,
    customer_id: str,
) -> CustomerState | None:
    """Retrieve customer state from the database."""
    result = await session.execute(
        select(CustomerState).where(CustomerState.customer_id == customer_id)
    )
    return result.scalar_one_or_none()


async def update_customer_state(
    session: AsyncSession,
    customer_id: str,
    max_multiplier: float = 1.5,
) -> CustomerState:
    """Increment customer complaint count and recompute multiplier."""
    state = await get_customer_state(session, customer_id)
    now = datetime.now(timezone.utc)

    if state is None:
        state = CustomerState(
            customer_id=customer_id,
            complaint_count_30d=1,
            escalation_count_30d=0,
            last_complaint_at=now,
            computed_multiplier=1.0,
        )
        session.add(state)
    else:
        state.complaint_count_30d += 1
        state.last_complaint_at = now

    state.computed_multiplier = compute_customer_multiplier(
        complaint_count_30d=state.complaint_count_30d,
        escalation_count_30d=state.escalation_count_30d,
        last_complaint_at=state.last_complaint_at,
        max_multiplier=max_multiplier,
    )

    await session.flush()

    logger.info(
        "customer_state_updated",
        customer_id=customer_id,
        complaint_count=state.complaint_count_30d,
        multiplier=round(state.computed_multiplier, 4),
    )

    return state


async def record_escalation(
    session: AsyncSession,
    customer_id: str,
    max_multiplier: float = 1.5,
) -> CustomerState:
    """Record an escalation event for a customer."""
    state = await get_customer_state(session, customer_id)
    if state is None:
        state = CustomerState(
            customer_id=customer_id,
            complaint_count_30d=0,
            escalation_count_30d=1,
            last_complaint_at=datetime.now(timezone.utc),
            computed_multiplier=1.0,
        )
        session.add(state)
    else:
        state.escalation_count_30d += 1

    state.computed_multiplier = compute_customer_multiplier(
        complaint_count_30d=state.complaint_count_30d,
        escalation_count_30d=state.escalation_count_30d,
        last_complaint_at=state.last_complaint_at,
        max_multiplier=max_multiplier,
    )

    await session.flush()
    return state


async def get_system_metrics(session: AsyncSession) -> dict[str, float]:
    """Retrieve system-level metrics."""
    result = await session.execute(select(SystemState))
    rows = result.scalars().all()
    return {row.metric_name: row.metric_value for row in rows}


async def compute_state_multipliers(
    session: AsyncSession,
    customer_id: str | None,
    max_multiplier: float = 1.5,
) -> StateMultiplierResult:
    """Compute combined state multipliers for a scoring event."""
    # Customer multiplier
    customer_mult = 1.0
    if customer_id:
        state = await get_customer_state(session, customer_id)
        if state:
            customer_mult = state.computed_multiplier

    # System multiplier
    system_metrics = await get_system_metrics(session)
    system_mult = compute_system_multiplier(
        open_ticket_ratio=system_metrics.get("open_ticket_ratio", 0.0),
        breach_rate=system_metrics.get("breach_rate", 0.0),
        max_multiplier=max_multiplier,
    )

    combined = min(customer_mult * system_mult, max_multiplier)

    logger.info(
        "state_multipliers_computed",
        customer_id=customer_id,
        customer_multiplier=round(customer_mult, 4),
        system_multiplier=round(system_mult, 4),
        combined=round(combined, 4),
    )

    return StateMultiplierResult(
        customer_multiplier=customer_mult,
        system_multiplier=system_mult,
        combined=combined,
    )
