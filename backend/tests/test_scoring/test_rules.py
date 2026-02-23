"""Tests for the rule evaluation engine."""

from __future__ import annotations

import pytest

from response_ledger.scoring.rules import (
    DEFAULT_RULE_WEIGHTS,
    RuleContext,
    evaluate_rules,
)


class TestRuleContext:
    """Tests for RuleContext."""

    def test_searchable_text_combines_subject_and_description(self) -> None:
        ctx = RuleContext(
            ticket_id="T1",
            subject="Unauthorized Charge",
            description="I see a BILLING error",
        )
        assert "unauthorized charge" in ctx.searchable_text
        assert "billing error" in ctx.searchable_text

    def test_searchable_text_empty(self) -> None:
        ctx = RuleContext(ticket_id="T1")
        assert ctx.searchable_text == " "


class TestFinancialKeywordRule:
    """Tests for financial keyword detection."""

    def test_fraud_keyword_triggers(self) -> None:
        ctx = RuleContext(ticket_id="T1", subject="fraud on my account")
        result = evaluate_rules(ctx)
        assert result.breakdown["financial_keyword"] > 0.0

    def test_multiple_keywords_increase_score(self) -> None:
        ctx_single = RuleContext(ticket_id="T1", subject="fraud")
        ctx_multi = RuleContext(
            ticket_id="T2",
            subject="fraud unauthorized charge billing refund",
        )
        r1 = evaluate_rules(ctx_single)
        r2 = evaluate_rules(ctx_multi)
        assert r2.breakdown["financial_keyword"] > r1.breakdown["financial_keyword"]

    def test_no_keywords_zero_score(self) -> None:
        ctx = RuleContext(ticket_id="T1", subject="general question about service")
        result = evaluate_rules(ctx)
        assert result.breakdown["financial_keyword"] == 0.0


class TestRegulatoryKeywordRule:
    """Tests for regulatory keyword detection."""

    def test_cfpb_triggers(self) -> None:
        ctx = RuleContext(ticket_id="T1", subject="filing cfpb complaint")
        result = evaluate_rules(ctx)
        assert result.breakdown["regulatory_keyword"] > 0.0

    def test_extra_regulatory_keywords(self) -> None:
        ctx = RuleContext(ticket_id="T1", subject="this involves fintech_regulator")
        result = evaluate_rules(
            ctx, regulatory_keywords={"fintech_regulator"}
        )
        assert result.breakdown["regulatory_keyword"] > 0.0

    def test_no_regulatory_keywords(self) -> None:
        ctx = RuleContext(ticket_id="T1", subject="how do I reset password")
        result = evaluate_rules(ctx)
        assert result.breakdown["regulatory_keyword"] == 0.0


class TestEscalationTagRule:
    """Tests for escalation tag detection."""

    def test_escalated_tag_triggers(self) -> None:
        ctx = RuleContext(ticket_id="T1", tags=["escalated", "billing"])
        result = evaluate_rules(ctx)
        assert result.breakdown["escalation_tag"] > 0.0

    def test_no_escalation_tags(self) -> None:
        ctx = RuleContext(ticket_id="T1", tags=["general", "inquiry"])
        result = evaluate_rules(ctx)
        assert result.breakdown["escalation_tag"] == 0.0


class TestRepeatComplaintRule:
    """Tests for repeat complaint detection."""

    def test_repeat_complaint_triggers(self) -> None:
        ctx = RuleContext(ticket_id="T1", is_repeat=True)
        result = evaluate_rules(ctx)
        assert result.breakdown["repeat_complaint"] > 0.0

    def test_first_complaint_no_trigger(self) -> None:
        ctx = RuleContext(ticket_id="T1", is_repeat=False)
        result = evaluate_rules(ctx)
        assert result.breakdown["repeat_complaint"] == 0.0


class TestVIPCustomerRule:
    """Tests for VIP customer detection."""

    def test_vip_triggers(self) -> None:
        ctx = RuleContext(ticket_id="T1", is_vip=True)
        result = evaluate_rules(ctx)
        assert result.breakdown["vip_customer"] > 0.0

    def test_non_vip(self) -> None:
        ctx = RuleContext(ticket_id="T1", is_vip=False)
        result = evaluate_rules(ctx)
        assert result.breakdown["vip_customer"] == 0.0


class TestChannelUrgencyRule:
    """Tests for channel urgency scoring."""

    def test_phone_highest(self) -> None:
        ctx = RuleContext(ticket_id="T1", channel="phone")
        result = evaluate_rules(ctx)
        phone_score = result.breakdown["channel_urgency"]

        ctx2 = RuleContext(ticket_id="T2", channel="email")
        result2 = evaluate_rules(ctx2)
        email_score = result2.breakdown["channel_urgency"]

        assert phone_score > email_score


class TestRuleEvaluation:
    """Tests for the overall rule evaluation."""

    def test_total_base_score_non_negative(self) -> None:
        ctx = RuleContext(ticket_id="T1")
        result = evaluate_rules(ctx)
        assert result.total_base_score >= 0.0

    def test_custom_weights(self) -> None:
        ctx = RuleContext(ticket_id="T1", subject="fraud", tags=["escalated"])
        custom_weights = {"financial_keyword": 0.5, "escalation_tag": 0.5}
        result = evaluate_rules(ctx, rule_weights=custom_weights)
        assert "financial_keyword" in result.breakdown
        assert "escalation_tag" in result.breakdown
        assert len(result.breakdown) == 2

    def test_unknown_rule_skipped(self) -> None:
        ctx = RuleContext(ticket_id="T1")
        result = evaluate_rules(ctx, rule_weights={"nonexistent_rule": 0.5})
        assert len(result.rule_results) == 0

    def test_all_default_rules_evaluated(self) -> None:
        ctx = RuleContext(ticket_id="T1", subject="test", tags=["test"])
        result = evaluate_rules(ctx)
        assert len(result.breakdown) == len(DEFAULT_RULE_WEIGHTS)

    def test_high_urgency_ticket_gets_high_score(self) -> None:
        ctx = RuleContext(
            ticket_id="T1",
            subject="unauthorized fraud charge billing dispute",
            description="cfpb regulatory compliance complaint",
            tags=["escalated", "urgent"],
            is_repeat=True,
            is_vip=True,
            channel="phone",
        )
        result = evaluate_rules(ctx)
        assert result.total_base_score > 0.5
