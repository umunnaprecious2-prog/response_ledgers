"""Scoring orchestration engine.

Priority Score = Base rule weight + AI adjustment (capped) + State multipliers,
then apply guardrail overrides.

Every scoring event is persisted immutably.
"""

from __future__ import annotations

from datetime import datetime, timezone

import structlog
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.ai.classifier import AIClassificationResult, classify_ticket, fallback_result
from response_ledger.api.schemas import PriorityLevel
from response_ledger.models.database import PolicyVersion, ScoringEvent, Ticket
from response_ledger.scoring.guardrails import evaluate_guardrails
from response_ledger.scoring.rules import RuleContext, evaluate_rules
from response_ledger.state.engine import (
    StateMultiplierResult,
    compute_state_multipliers,
    update_customer_state,
)

logger = structlog.get_logger()

# Score-to-priority mapping thresholds
PRIORITY_THRESHOLDS: list[tuple[float, PriorityLevel]] = [
    (0.75, PriorityLevel.CRITICAL),
    (0.50, PriorityLevel.HIGH),
    (0.25, PriorityLevel.MEDIUM),
    (0.00, PriorityLevel.LOW),
]


def score_to_priority(score: float) -> PriorityLevel:
    """Map a numeric score to a priority level."""
    for threshold, priority in PRIORITY_THRESHOLDS:
        if score >= threshold:
            return priority
    return PriorityLevel.LOW


async def get_active_policy(session: AsyncSession) -> PolicyVersion | None:
    """Retrieve the currently active policy version."""
    result = await session.execute(
        select(PolicyVersion).where(PolicyVersion.is_active.is_(True)).limit(1)
    )
    return result.scalar_one_or_none()


async def score_ticket(
    session: AsyncSession,
    ticket: Ticket,
    subject: str,
    tags: list[str],
    openai_api_key: str,
    openai_model: str = "gpt-4o-mini",
    ai_adjustment_cap: float = 0.3,
    state_multiplier_max: float = 1.5,
) -> ScoringEvent:
    """Execute full scoring pipeline for a ticket.

    Pipeline:
    1. Load active policy (weights + guardrail config)
    2. Evaluate deterministic rules
    3. Get AI classification (with fallback)
    4. Compute state multipliers
    5. Combine: (base_score + ai_adjustment) * state_multiplier
    6. Map to priority level
    7. Apply guardrails
    8. Persist immutable scoring event
    9. Update ticket

    Returns:
        Persisted ScoringEvent record.
    """
    # 1. Load active policy
    policy = await get_active_policy(session)
    if policy is None:
        policy = await _create_default_policy(session)

    rule_weights: dict[str, float] = policy.rule_weights or {}
    guardrail_config: dict = policy.guardrail_config or {}
    regulatory_keywords: set[str] = set(guardrail_config.get("regulatory_keywords", []))

    # 2. Evaluate rules
    rule_context = RuleContext(
        ticket_id=ticket.id,
        subject=subject,
        tags=tags,
        customer_id=ticket.customer_id,
        is_repeat=False,
        is_vip=False,
    )
    rule_result = evaluate_rules(
        context=rule_context,
        rule_weights=rule_weights if rule_weights else None,
        regulatory_keywords=regulatory_keywords if regulatory_keywords else None,
    )

    # 3. AI classification
    ai_result: AIClassificationResult
    try:
        ai_result = await classify_ticket(
            subject=subject,
            tags=tags,
            api_key=openai_api_key,
            model=openai_model,
            adjustment_cap=ai_adjustment_cap,
        )
    except Exception:
        logger.error("ai_classification_unexpected_failure", ticket_id=ticket.id)
        ai_result = fallback_result()

    # 4. State multipliers
    state_result: StateMultiplierResult = await compute_state_multipliers(
        session=session,
        customer_id=ticket.customer_id,
        max_multiplier=state_multiplier_max,
    )

    # Update customer state for this new complaint
    if ticket.customer_id:
        await update_customer_state(
            session=session,
            customer_id=ticket.customer_id,
            max_multiplier=state_multiplier_max,
        )

    # 5. Combine scores
    base_plus_ai = rule_result.total_base_score + ai_result.capped_adjustment
    raw_score = max(0.0, min(1.0, base_plus_ai * state_result.combined))

    # 6. Map to priority
    computed_priority = score_to_priority(raw_score)

    # 7. Apply guardrails
    previous_priority: PriorityLevel | None = None
    if ticket.current_priority:
        try:
            previous_priority = PriorityLevel(ticket.current_priority)
        except ValueError:
            pass

    guardrail_result = evaluate_guardrails(
        computed_score=raw_score,
        computed_priority=computed_priority,
        previous_priority=previous_priority,
        rule_breakdown=rule_result.breakdown,
        guardrail_config=guardrail_config,
    )

    final_priority = guardrail_result.forced_priority or computed_priority
    final_score = guardrail_result.score_override or raw_score

    # 8. Persist scoring event
    scoring_event = ScoringEvent(
        ticket_id=ticket.id,
        policy_version_id=policy.id,
        rule_breakdown=rule_result.breakdown,
        ai_breakdown=ai_result.as_dict(),
        state_multipliers=state_result.as_dict(),
        guardrail_applied=guardrail_result.applied,
        guardrail_reason=guardrail_result.reason,
        final_score=round(final_score, 4),
        priority=final_priority.value,
        timestamp=datetime.now(timezone.utc),
    )
    session.add(scoring_event)

    # 9. Update ticket
    ticket.current_priority = final_priority.value
    ticket.current_score = round(final_score, 4)
    ticket.last_scored_at = datetime.now(timezone.utc)

    await session.flush()

    logger.info(
        "ticket_scored",
        ticket_id=ticket.id,
        base_score=round(rule_result.total_base_score, 4),
        ai_adjustment=round(ai_result.capped_adjustment, 4),
        state_multiplier=round(state_result.combined, 4),
        raw_score=round(raw_score, 4),
        final_score=round(final_score, 4),
        priority=final_priority.value,
        guardrail_applied=guardrail_result.applied,
        ai_fallback=ai_result.fallback_used,
        policy_version=policy.version,
    )

    return scoring_event


async def _create_default_policy(session: AsyncSession) -> PolicyVersion:
    """Create and activate a default policy if none exists."""
    from response_ledger.scoring.rules import DEFAULT_RULE_WEIGHTS

    policy = PolicyVersion(
        version="1.0.0-default",
        description="Auto-generated default policy",
        rule_weights=DEFAULT_RULE_WEIGHTS,
        guardrail_config={
            "prevent_critical_downgrade": True,
            "financial_threshold": 0.8,
            "regulatory_keywords": [],
        },
        is_active=True,
        activated_at=datetime.now(timezone.utc),
    )
    session.add(policy)
    await session.flush()

    logger.info("default_policy_created", policy_id=policy.id, version=policy.version)
    return policy
