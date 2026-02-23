"""Rule evaluation engine for deterministic scoring.

Rules are evaluated against ticket metadata to produce base priority scores.
Each rule contributes a weighted value to the total base score.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Protocol

import structlog

logger = structlog.get_logger()


# --- Default rule weights (overridden by active policy) ---

DEFAULT_RULE_WEIGHTS: dict[str, float] = {
    "financial_keyword": 0.30,
    "regulatory_keyword": 0.25,
    "escalation_tag": 0.20,
    "repeat_complaint": 0.10,
    "vip_customer": 0.10,
    "channel_urgency": 0.05,
}

# --- Keyword sets ---

FINANCIAL_KEYWORDS: set[str] = {
    "fraud",
    "unauthorized",
    "charge",
    "billing",
    "refund",
    "payment",
    "transaction",
    "overdraft",
    "fee",
    "overcharge",
    "wire",
    "ach",
    "dispute",
    "chargeback",
}

REGULATORY_KEYWORDS: set[str] = {
    "regulatory",
    "compliance",
    "cfpb",
    "fdic",
    "occ",
    "sec",
    "finra",
    "complaint",
    "ombudsman",
    "attorney general",
    "class action",
    "lawsuit",
    "legal",
    "subpoena",
    "consent order",
}

ESCALATION_TAGS: set[str] = {
    "escalated",
    "urgent",
    "executive",
    "supervisor",
    "complaint",
    "critical",
}


class RuleEvaluator(Protocol):
    """Protocol for rule evaluators."""

    def evaluate(self, context: RuleContext) -> float: ...


@dataclass(frozen=True)
class RuleContext:
    """Input context for rule evaluation."""

    ticket_id: str
    subject: str = ""
    description: str = ""
    tags: list[str] = field(default_factory=list)
    customer_id: str | None = None
    is_repeat: bool = False
    is_vip: bool = False
    channel: str = "email"

    @property
    def searchable_text(self) -> str:
        """Combined lowercase text for keyword matching."""
        return f"{self.subject} {self.description}".lower()


@dataclass(frozen=True)
class RuleResult:
    """Result from a single rule evaluation."""

    rule_name: str
    triggered: bool
    raw_score: float
    weight: float
    weighted_score: float


@dataclass(frozen=True)
class RuleEvaluationResult:
    """Complete result from rule evaluation."""

    rule_results: list[RuleResult]
    total_base_score: float
    breakdown: dict[str, float]


def _evaluate_financial_keyword(context: RuleContext) -> float:
    """Check for financial keywords in ticket text."""
    text = context.searchable_text
    matches = sum(1 for kw in FINANCIAL_KEYWORDS if kw in text)
    return min(1.0, matches * 0.25)


def _evaluate_regulatory_keyword(
    context: RuleContext, extra_keywords: set[str] | None = None
) -> float:
    """Check for regulatory keywords in ticket text."""
    text = context.searchable_text
    keywords = REGULATORY_KEYWORDS | (extra_keywords or set())
    matches = sum(1 for kw in keywords if kw in text)
    return min(1.0, matches * 0.33)


def _evaluate_escalation_tag(context: RuleContext) -> float:
    """Check for escalation tags on the ticket."""
    tag_set = {t.lower() for t in context.tags}
    matches = tag_set & ESCALATION_TAGS
    return 1.0 if matches else 0.0


def _evaluate_repeat_complaint(context: RuleContext) -> float:
    """Check if this is a repeat complaint from the same customer."""
    return 1.0 if context.is_repeat else 0.0


def _evaluate_vip_customer(context: RuleContext) -> float:
    """Check if the customer is a VIP."""
    return 1.0 if context.is_vip else 0.0


def _evaluate_channel_urgency(context: RuleContext) -> float:
    """Score based on communication channel urgency."""
    channel_scores: dict[str, float] = {
        "phone": 1.0,
        "chat": 0.8,
        "social": 0.7,
        "email": 0.3,
        "web": 0.2,
    }
    return channel_scores.get(context.channel.lower(), 0.3)


# Registry of built-in rules
RULE_EVALUATORS: dict[str, Any] = {
    "financial_keyword": _evaluate_financial_keyword,
    "regulatory_keyword": _evaluate_regulatory_keyword,
    "escalation_tag": _evaluate_escalation_tag,
    "repeat_complaint": _evaluate_repeat_complaint,
    "vip_customer": _evaluate_vip_customer,
    "channel_urgency": _evaluate_channel_urgency,
}


def evaluate_rules(
    context: RuleContext,
    rule_weights: dict[str, float] | None = None,
    regulatory_keywords: set[str] | None = None,
) -> RuleEvaluationResult:
    """Evaluate all rules against a ticket context.

    Args:
        context: The ticket context to evaluate.
        rule_weights: Policy-defined weights (defaults to DEFAULT_RULE_WEIGHTS).
        regulatory_keywords: Additional regulatory keywords from policy config.

    Returns:
        Complete rule evaluation result with breakdown.
    """
    weights = rule_weights or DEFAULT_RULE_WEIGHTS
    results: list[RuleResult] = []
    total = 0.0

    for rule_name, weight in weights.items():
        evaluator = RULE_EVALUATORS.get(rule_name)
        if evaluator is None:
            logger.warning("unknown_rule", rule_name=rule_name)
            continue

        if rule_name == "regulatory_keyword":
            raw_score = evaluator(context, regulatory_keywords)
        else:
            raw_score = evaluator(context)

        weighted_score = raw_score * weight
        total += weighted_score

        results.append(
            RuleResult(
                rule_name=rule_name,
                triggered=raw_score > 0.0,
                raw_score=raw_score,
                weight=weight,
                weighted_score=weighted_score,
            )
        )

    breakdown = {r.rule_name: r.weighted_score for r in results}

    logger.info(
        "rule_evaluation_complete",
        ticket_id=context.ticket_id,
        total_base_score=round(total, 4),
        rules_triggered=sum(1 for r in results if r.triggered),
    )

    return RuleEvaluationResult(
        rule_results=results,
        total_base_score=total,
        breakdown=breakdown,
    )
