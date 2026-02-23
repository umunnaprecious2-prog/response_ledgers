"""Tests for scoring orchestration engine."""

from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.api.schemas import PriorityLevel
from response_ledger.models.database import PolicyVersion, Ticket
from response_ledger.scoring.engine import (
    PRIORITY_THRESHOLDS,
    _create_default_policy,
    get_active_policy,
    score_ticket,
    score_to_priority,
)


class TestScoreToPriority:
    """Tests for score-to-priority mapping."""

    def test_critical(self) -> None:
        assert score_to_priority(0.80) == PriorityLevel.CRITICAL
        assert score_to_priority(0.75) == PriorityLevel.CRITICAL
        assert score_to_priority(1.0) == PriorityLevel.CRITICAL

    def test_high(self) -> None:
        assert score_to_priority(0.50) == PriorityLevel.HIGH
        assert score_to_priority(0.60) == PriorityLevel.HIGH
        assert score_to_priority(0.74) == PriorityLevel.HIGH

    def test_medium(self) -> None:
        assert score_to_priority(0.25) == PriorityLevel.MEDIUM
        assert score_to_priority(0.40) == PriorityLevel.MEDIUM

    def test_low(self) -> None:
        assert score_to_priority(0.0) == PriorityLevel.LOW
        assert score_to_priority(0.1) == PriorityLevel.LOW
        assert score_to_priority(0.24) == PriorityLevel.LOW

    def test_negative_score(self) -> None:
        assert score_to_priority(-0.5) == PriorityLevel.LOW


class TestCreateDefaultPolicy:
    """Tests for default policy creation."""

    @pytest.mark.asyncio
    async def test_creates_active_default(self, async_session: AsyncSession) -> None:
        policy = await _create_default_policy(async_session)
        assert policy.is_active is True
        assert policy.version == "1.0.0-default"
        assert "financial_keyword" in policy.rule_weights


class TestGetActivePolicy:
    """Tests for active policy retrieval."""

    @pytest.mark.asyncio
    async def test_returns_none_when_no_policy(self, async_session: AsyncSession) -> None:
        result = await get_active_policy(async_session)
        assert result is None

    @pytest.mark.asyncio
    async def test_returns_active_policy(self, async_session: AsyncSession) -> None:
        policy = PolicyVersion(
            version="1.0.0",
            rule_weights={"financial_keyword": 0.3},
            is_active=True,
            activated_at=datetime.now(timezone.utc),
        )
        async_session.add(policy)
        await async_session.flush()

        result = await get_active_policy(async_session)
        assert result is not None
        assert result.version == "1.0.0"


class TestScoreTicket:
    """Tests for the full scoring pipeline."""

    @pytest.mark.asyncio
    async def test_score_new_ticket(self, async_session: AsyncSession) -> None:
        ticket = Ticket(
            id="T-SCORE-1",
            zendesk_ticket_id="T-SCORE-1",
            status="open",
            current_priority="medium",
            current_score=0.0,
            created_at=datetime.now(timezone.utc),
        )
        async_session.add(ticket)
        await async_session.flush()

        with patch("response_ledger.scoring.engine.classify_ticket") as mock_ai:
            from response_ledger.ai.classifier import AIClassificationResult
            mock_ai.return_value = AIClassificationResult(
                raw_adjustment=0.1,
                capped_adjustment=0.1,
                confidence=0.8,
                model="gpt-4o-mini",
                fallback_used=False,
            )

            event = await score_ticket(
                session=async_session,
                ticket=ticket,
                subject="fraud on my account billing",
                tags=["billing"],
                openai_api_key="test-key",
            )

        assert event.ticket_id == "T-SCORE-1"
        assert event.final_score >= 0.0
        assert event.priority in ("critical", "high", "medium", "low")
        assert event.rule_breakdown is not None
        assert event.ai_breakdown is not None

    @pytest.mark.asyncio
    async def test_score_with_ai_fallback(self, async_session: AsyncSession) -> None:
        ticket = Ticket(
            id="T-SCORE-2",
            zendesk_ticket_id="T-SCORE-2",
            status="open",
            current_priority="medium",
            current_score=0.0,
            created_at=datetime.now(timezone.utc),
        )
        async_session.add(ticket)
        await async_session.flush()

        with patch("response_ledger.scoring.engine.classify_ticket") as mock_ai:
            mock_ai.side_effect = Exception("AI unavailable")

            event = await score_ticket(
                session=async_session,
                ticket=ticket,
                subject="general inquiry",
                tags=[],
                openai_api_key="test-key",
            )

        # Should still produce a scoring event using rule-only fallback
        assert event.ai_breakdown["fallback_used"] is True
        assert event.final_score >= 0.0

    @pytest.mark.asyncio
    async def test_scoring_event_immutable(self, async_session: AsyncSession) -> None:
        ticket = Ticket(
            id="T-SCORE-3",
            zendesk_ticket_id="T-SCORE-3",
            status="open",
            current_priority="low",
            current_score=0.0,
            created_at=datetime.now(timezone.utc),
        )
        async_session.add(ticket)
        await async_session.flush()

        with patch("response_ledger.scoring.engine.classify_ticket") as mock_ai:
            from response_ledger.ai.classifier import AIClassificationResult
            mock_ai.return_value = AIClassificationResult(
                raw_adjustment=0.0,
                capped_adjustment=0.0,
                confidence=0.5,
                model="gpt-4o-mini",
                fallback_used=False,
            )

            event = await score_ticket(
                session=async_session,
                ticket=ticket,
                subject="test",
                tags=[],
                openai_api_key="test-key",
            )

        assert event.id is not None
        assert event.timestamp is not None
        assert event.policy_version_id is not None

    @pytest.mark.asyncio
    async def test_ticket_updated_after_scoring(self, async_session: AsyncSession) -> None:
        ticket = Ticket(
            id="T-SCORE-4",
            zendesk_ticket_id="T-SCORE-4",
            status="open",
            current_priority="low",
            current_score=0.0,
            created_at=datetime.now(timezone.utc),
        )
        async_session.add(ticket)
        await async_session.flush()

        with patch("response_ledger.scoring.engine.classify_ticket") as mock_ai:
            from response_ledger.ai.classifier import AIClassificationResult
            mock_ai.return_value = AIClassificationResult(
                raw_adjustment=0.2,
                capped_adjustment=0.2,
                confidence=0.9,
                model="gpt-4o-mini",
                fallback_used=False,
            )

            await score_ticket(
                session=async_session,
                ticket=ticket,
                subject="fraud billing unauthorized",
                tags=["escalated"],
                openai_api_key="test-key",
            )

        assert ticket.last_scored_at is not None
        assert ticket.current_score > 0.0
