"""Tests for guardrail enforcement."""

from __future__ import annotations

import pytest

from response_ledger.api.schemas import PriorityLevel
from response_ledger.scoring.guardrails import evaluate_guardrails


class TestPreventCriticalDowngrade:
    """Tests for the critical downgrade prevention guardrail."""

    def test_blocks_downgrade_from_critical(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.3,
            computed_priority=PriorityLevel.MEDIUM,
            previous_priority=PriorityLevel.CRITICAL,
            rule_breakdown={"financial_keyword": 0.1, "regulatory_keyword": 0.0},
            guardrail_config={"prevent_critical_downgrade": True},
        )
        assert result.applied is True
        assert result.forced_priority == PriorityLevel.CRITICAL
        assert "downgrade" in (result.reason or "").lower()

    def test_allows_downgrade_when_disabled(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.3,
            computed_priority=PriorityLevel.MEDIUM,
            previous_priority=PriorityLevel.CRITICAL,
            rule_breakdown={"financial_keyword": 0.1, "regulatory_keyword": 0.0},
            guardrail_config={"prevent_critical_downgrade": False},
        )
        assert result.applied is False or result.forced_priority != PriorityLevel.CRITICAL

    def test_no_block_when_staying_critical(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.8,
            computed_priority=PriorityLevel.CRITICAL,
            previous_priority=PriorityLevel.CRITICAL,
            rule_breakdown={"financial_keyword": 0.1, "regulatory_keyword": 0.0},
            guardrail_config={"prevent_critical_downgrade": True},
        )
        assert result.forced_priority is None or result.forced_priority == PriorityLevel.CRITICAL

    def test_no_block_for_non_critical_previous(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.3,
            computed_priority=PriorityLevel.MEDIUM,
            previous_priority=PriorityLevel.HIGH,
            rule_breakdown={"financial_keyword": 0.1, "regulatory_keyword": 0.0},
            guardrail_config={"prevent_critical_downgrade": True},
        )
        # Should not trigger the critical downgrade guardrail
        assert result.forced_priority != PriorityLevel.CRITICAL or not result.applied


class TestFinancialThreshold:
    """Tests for financial threshold guardrail."""

    def test_escalates_when_above_threshold(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.3,
            computed_priority=PriorityLevel.LOW,
            previous_priority=None,
            rule_breakdown={"financial_keyword": 0.5, "regulatory_keyword": 0.4},
            guardrail_config={"financial_threshold": 0.8},
        )
        assert result.applied is True
        assert result.forced_priority in (PriorityLevel.HIGH, PriorityLevel.CRITICAL)

    def test_no_escalation_below_threshold(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.3,
            computed_priority=PriorityLevel.LOW,
            previous_priority=None,
            rule_breakdown={"financial_keyword": 0.1, "regulatory_keyword": 0.1},
            guardrail_config={"financial_threshold": 0.8},
        )
        assert result.forced_priority is None or not result.applied

    def test_no_escalation_when_already_high(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.6,
            computed_priority=PriorityLevel.HIGH,
            previous_priority=None,
            rule_breakdown={"financial_keyword": 0.5, "regulatory_keyword": 0.4},
            guardrail_config={"financial_threshold": 0.8},
        )
        # Already high, financial threshold shouldn't force another escalation
        # (it only forces to HIGH if currently below HIGH)
        if result.applied:
            assert result.forced_priority in (PriorityLevel.HIGH, PriorityLevel.CRITICAL)


class TestRegulatoryOverride:
    """Tests for regulatory keyword override guardrail."""

    def test_regulatory_score_forces_critical(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.3,
            computed_priority=PriorityLevel.LOW,
            previous_priority=None,
            rule_breakdown={"financial_keyword": 0.0, "regulatory_keyword": 0.25},
            guardrail_config={},
        )
        assert result.applied is True
        assert result.forced_priority == PriorityLevel.CRITICAL

    def test_low_regulatory_score_no_override(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.3,
            computed_priority=PriorityLevel.LOW,
            previous_priority=None,
            rule_breakdown={"financial_keyword": 0.0, "regulatory_keyword": 0.05},
            guardrail_config={},
        )
        assert result.forced_priority != PriorityLevel.CRITICAL or not result.applied


class TestNoGuardrailConfig:
    """Tests with no guardrail configuration (defaults)."""

    def test_default_config_used(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.3,
            computed_priority=PriorityLevel.MEDIUM,
            previous_priority=PriorityLevel.CRITICAL,
            rule_breakdown={"financial_keyword": 0.0, "regulatory_keyword": 0.0},
            guardrail_config=None,
        )
        # Default: prevent_critical_downgrade is True
        assert result.applied is True
        assert result.forced_priority == PriorityLevel.CRITICAL

    def test_no_previous_priority(self) -> None:
        result = evaluate_guardrails(
            computed_score=0.3,
            computed_priority=PriorityLevel.MEDIUM,
            previous_priority=None,
            rule_breakdown={"financial_keyword": 0.0, "regulatory_keyword": 0.0},
            guardrail_config=None,
        )
        assert result.applied is False
