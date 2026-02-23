"""Tests for SLA monitoring and breach detection."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.api.schemas import PriorityLevel, SlaStatus
from response_ledger.config.settings import Settings
from response_ledger.models.database import Ticket
from response_ledger.sla.monitor import (
    check_all_sla_status,
    compute_sla_status,
    get_breach_entries,
    get_sla_target_minutes,
)


def _make_settings(**overrides: int) -> Settings:
    """Create test settings."""
    return Settings(
        openai_api_key="test-key",
        zendesk_subdomain="test",
        zendesk_email="test@test.com",
        zendesk_api_token="test-token",
        sla_critical_minutes=overrides.get("sla_critical_minutes", 30),
        sla_high_minutes=overrides.get("sla_high_minutes", 120),
        sla_medium_minutes=overrides.get("sla_medium_minutes", 480),
        sla_low_minutes=overrides.get("sla_low_minutes", 1440),
        sla_pre_breach_warning_pct=0.75,
    )


def _make_ticket(
    ticket_id: str = "T-001",
    priority: str = "medium",
    created_minutes_ago: int = 60,
    first_response: bool = False,
) -> Ticket:
    """Create a test ticket."""
    now = datetime.now(timezone.utc)
    ticket = Ticket(
        id=ticket_id,
        zendesk_ticket_id=ticket_id,
        status="open",
        current_priority=priority,
        current_score=0.5,
        created_at=now - timedelta(minutes=created_minutes_ago),
    )
    if first_response:
        ticket.first_response_at = now - timedelta(minutes=created_minutes_ago // 2)
    return ticket


class TestGetSlaTargetMinutes:
    """Tests for SLA target retrieval."""

    def test_critical_target(self) -> None:
        settings = _make_settings()
        assert get_sla_target_minutes(PriorityLevel.CRITICAL, settings) == 30

    def test_high_target(self) -> None:
        settings = _make_settings()
        assert get_sla_target_minutes(PriorityLevel.HIGH, settings) == 120

    def test_medium_target(self) -> None:
        settings = _make_settings()
        assert get_sla_target_minutes(PriorityLevel.MEDIUM, settings) == 480

    def test_low_target(self) -> None:
        settings = _make_settings()
        assert get_sla_target_minutes(PriorityLevel.LOW, settings) == 1440


class TestComputeSlaStatus:
    """Tests for individual ticket SLA status computation."""

    def test_within_sla(self) -> None:
        settings = _make_settings()
        ticket = _make_ticket(priority="medium", created_minutes_ago=60)
        result = compute_sla_status(ticket, settings)
        assert result.status == SlaStatus.WITHIN
        assert result.remaining_minutes > 0

    def test_warning_status(self) -> None:
        settings = _make_settings()
        # 75% of 480 minutes = 360 minutes
        ticket = _make_ticket(priority="medium", created_minutes_ago=370)
        result = compute_sla_status(ticket, settings)
        assert result.status == SlaStatus.WARNING

    def test_breached_status(self) -> None:
        settings = _make_settings()
        ticket = _make_ticket(priority="critical", created_minutes_ago=60)
        result = compute_sla_status(ticket, settings)
        assert result.status == SlaStatus.BREACHED
        assert result.remaining_minutes == 0.0

    def test_with_first_response(self) -> None:
        settings = _make_settings()
        ticket = _make_ticket(priority="medium", created_minutes_ago=100, first_response=True)
        result = compute_sla_status(ticket, settings)
        # First response happened at 50 minutes, well within 480 SLA
        assert result.status == SlaStatus.WITHIN

    def test_elapsed_minutes_positive(self) -> None:
        settings = _make_settings()
        ticket = _make_ticket(priority="low", created_minutes_ago=10)
        result = compute_sla_status(ticket, settings)
        assert result.elapsed_minutes > 0


class TestCheckAllSlaStatus:
    """Tests for system-wide SLA status."""

    @pytest.mark.asyncio
    async def test_empty_returns_zeros(self, async_session: AsyncSession) -> None:
        settings = _make_settings()
        summary = await check_all_sla_status(async_session, settings)
        assert summary.total_open == 0
        assert summary.breached == 0
        assert summary.warning == 0
        assert summary.within_sla == 0

    @pytest.mark.asyncio
    async def test_mixed_statuses(self, async_session: AsyncSession) -> None:
        settings = _make_settings()
        now = datetime.now(timezone.utc)

        # Within SLA
        t1 = Ticket(
            id="T-W", zendesk_ticket_id="T-W", status="open",
            current_priority="low", current_score=0.1,
            created_at=now - timedelta(minutes=10),
        )
        # Breached
        t2 = Ticket(
            id="T-B", zendesk_ticket_id="T-B", status="open",
            current_priority="critical", current_score=0.9,
            created_at=now - timedelta(minutes=60),
        )
        async_session.add_all([t1, t2])
        await async_session.flush()

        summary = await check_all_sla_status(async_session, settings)
        assert summary.total_open == 2
        assert summary.breached >= 1


class TestGetBreachEntries:
    """Tests for breach entry retrieval."""

    @pytest.mark.asyncio
    async def test_returns_breached_tickets(self, async_session: AsyncSession) -> None:
        settings = _make_settings()
        now = datetime.now(timezone.utc)

        t1 = Ticket(
            id="T-BREACH", zendesk_ticket_id="T-BREACH", status="open",
            current_priority="critical", current_score=0.9,
            created_at=now - timedelta(minutes=60),
        )
        async_session.add(t1)
        await async_session.flush()

        entries = await get_breach_entries(async_session, settings, include_warning=True)
        assert len(entries) >= 1
        assert entries[0].ticket_id == "T-BREACH"

    @pytest.mark.asyncio
    async def test_exclude_warnings(self, async_session: AsyncSession) -> None:
        settings = _make_settings()
        now = datetime.now(timezone.utc)

        # Warning ticket (75% of 480 = 360, so 370 minutes is warning)
        t1 = Ticket(
            id="T-WARN", zendesk_ticket_id="T-WARN", status="open",
            current_priority="medium", current_score=0.5,
            created_at=now - timedelta(minutes=370),
        )
        async_session.add(t1)
        await async_session.flush()

        entries = await get_breach_entries(async_session, settings, include_warning=False)
        # Should not include warning-only tickets
        warning_ids = [e.ticket_id for e in entries if e.status == SlaStatus.WARNING]
        assert len(warning_ids) == 0
