"""Guardrail enforcement for scoring decisions.

Guardrails override AI influence when deterministic conditions are met.
They prevent automatic downgrade of critical tickets and enforce
mandatory escalation when regulatory or financial thresholds are hit.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import structlog

from response_ledger.api.schemas import PriorityLevel, PRIORITY_RANK

logger = structlog.get_logger()


@dataclass(frozen=True)
class GuardrailResult:
    """Result of guardrail evaluation."""

    applied: bool
    reason: str | None
    forced_priority: PriorityLevel | None
    score_override: float | None


def evaluate_guardrails(
    computed_score: float,
    computed_priority: PriorityLevel,
    previous_priority: PriorityLevel | None,
    rule_breakdown: dict[str, float],
    guardrail_config: dict[str, Any] | None,
) -> GuardrailResult:
    """Evaluate guardrails against a scoring decision.

    Guardrails are deterministic overrides that take precedence over
    AI-influenced scoring when specific conditions are met.

    Args:
        computed_score: The score after rules + AI + state multipliers.
        computed_priority: The priority derived from the computed score.
        previous_priority: The ticket's previous priority (if any).
        rule_breakdown: Rule evaluation breakdown for threshold checks.
        guardrail_config: Policy-defined guardrail configuration.

    Returns:
        GuardrailResult indicating whether a guardrail was applied.
    """
    config = guardrail_config or {}
    prevent_critical_downgrade = config.get("prevent_critical_downgrade", True)
    financial_threshold = config.get("financial_threshold", 0.8)

    # Guardrail 1: Prevent automatic downgrade of critical tickets
    if prevent_critical_downgrade and previous_priority == PriorityLevel.CRITICAL:
        if PRIORITY_RANK.get(computed_priority, 0) < PRIORITY_RANK[PriorityLevel.CRITICAL]:
            logger.warning(
                "guardrail_critical_downgrade_blocked",
                computed_priority=computed_priority.value,
                previous_priority=previous_priority.value,
            )
            return GuardrailResult(
                applied=True,
                reason="Automatic downgrade of critical tickets is blocked by guardrail",
                forced_priority=PriorityLevel.CRITICAL,
                score_override=None,
            )

    # Guardrail 2: Financial threshold enforcement
    financial_score = rule_breakdown.get("financial_keyword", 0.0)
    regulatory_score = rule_breakdown.get("regulatory_keyword", 0.0)
    combined_regulatory_financial = financial_score + regulatory_score

    if combined_regulatory_financial >= financial_threshold:
        if PRIORITY_RANK.get(computed_priority, 0) < PRIORITY_RANK[PriorityLevel.HIGH]:
            logger.warning(
                "guardrail_financial_threshold_escalation",
                financial_score=financial_score,
                regulatory_score=regulatory_score,
                combined=combined_regulatory_financial,
                threshold=financial_threshold,
            )
            return GuardrailResult(
                applied=True,
                reason=(
                    f"Financial/regulatory score ({combined_regulatory_financial:.2f}) "
                    f"exceeds threshold ({financial_threshold:.2f}); "
                    f"escalated to high priority"
                ),
                forced_priority=PriorityLevel.HIGH,
                score_override=None,
            )

    # Guardrail 3: Regulatory keyword override — force critical
    if regulatory_score >= 0.20:
        if computed_priority != PriorityLevel.CRITICAL:
            logger.warning(
                "guardrail_regulatory_override",
                regulatory_score=regulatory_score,
            )
            return GuardrailResult(
                applied=True,
                reason=(
                    f"Regulatory keyword score ({regulatory_score:.2f}) "
                    f"triggers mandatory critical escalation"
                ),
                forced_priority=PriorityLevel.CRITICAL,
                score_override=None,
            )

    return GuardrailResult(
        applied=False,
        reason=None,
        forced_priority=None,
        score_override=None,
    )
