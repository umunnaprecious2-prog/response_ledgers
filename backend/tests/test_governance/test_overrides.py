"""Tests for override governance workflow."""

from __future__ import annotations

from datetime import datetime, timezone

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.api.schemas import PriorityLevel
from response_ledger.governance.overrides import (
    OverrideError,
    approve_override,
    reject_override,
    request_override,
)
from response_ledger.models.database import Ticket


async def _create_ticket(
    session: AsyncSession,
    ticket_id: str = "T-001",
    priority: str = "high",
) -> Ticket:
    """Helper to create a test ticket."""
    ticket = Ticket(
        id=ticket_id,
        zendesk_ticket_id=ticket_id,
        status="open",
        current_priority=priority,
        current_score=0.6,
        created_at=datetime.now(timezone.utc),
    )
    session.add(ticket)
    await session.flush()
    return ticket


class TestRequestOverride:
    """Tests for override request creation."""

    @pytest.mark.asyncio
    async def test_upgrade_applied_immediately(self, async_session: AsyncSession) -> None:
        await _create_ticket(async_session, "T-001", "medium")
        override = await request_override(
            session=async_session,
            ticket_id="T-001",
            requested_priority=PriorityLevel.HIGH,
            justification="Customer escalated via phone call",
            requested_by="agent@example.com",
        )
        assert override.status == "applied"
        assert override.is_downgrade is False

    @pytest.mark.asyncio
    async def test_downgrade_requires_approval(self, async_session: AsyncSession) -> None:
        await _create_ticket(async_session, "T-002", "critical")
        override = await request_override(
            session=async_session,
            ticket_id="T-002",
            requested_priority=PriorityLevel.MEDIUM,
            justification="Investigation complete, issue resolved",
            requested_by="agent@example.com",
        )
        assert override.status == "pending"
        assert override.is_downgrade is True

    @pytest.mark.asyncio
    async def test_ticket_not_found_raises(self, async_session: AsyncSession) -> None:
        with pytest.raises(OverrideError, match="not found"):
            await request_override(
                session=async_session,
                ticket_id="NONEXISTENT",
                requested_priority=PriorityLevel.HIGH,
                justification="This should fail because ticket doesn't exist",
                requested_by="agent@example.com",
            )


class TestApproveOverride:
    """Tests for override approval."""

    @pytest.mark.asyncio
    async def test_approve_pending_override(self, async_session: AsyncSession) -> None:
        await _create_ticket(async_session, "T-003", "high")
        override = await request_override(
            session=async_session,
            ticket_id="T-003",
            requested_priority=PriorityLevel.LOW,
            justification="Verified non-issue after investigation completed",
            requested_by="agent@example.com",
        )
        assert override.status == "pending"

        approved = await approve_override(
            session=async_session,
            override_id=override.id,
            approved_by="supervisor@example.com",
        )
        assert approved.status == "applied"
        assert approved.approved_by == "supervisor@example.com"

    @pytest.mark.asyncio
    async def test_approve_non_pending_raises(self, async_session: AsyncSession) -> None:
        await _create_ticket(async_session, "T-004", "medium")
        override = await request_override(
            session=async_session,
            ticket_id="T-004",
            requested_priority=PriorityLevel.HIGH,
            justification="Customer called to escalate this ticket",
            requested_by="agent@example.com",
        )
        # This is an upgrade, already applied
        assert override.status == "applied"

        with pytest.raises(OverrideError, match="cannot approve"):
            await approve_override(
                session=async_session,
                override_id=override.id,
                approved_by="supervisor@example.com",
            )

    @pytest.mark.asyncio
    async def test_approve_nonexistent_raises(self, async_session: AsyncSession) -> None:
        with pytest.raises(OverrideError, match="not found"):
            await approve_override(
                session=async_session,
                override_id="nonexistent-uuid",
                approved_by="supervisor@example.com",
            )


class TestRejectOverride:
    """Tests for override rejection."""

    @pytest.mark.asyncio
    async def test_reject_pending_override(self, async_session: AsyncSession) -> None:
        await _create_ticket(async_session, "T-005", "critical")
        override = await request_override(
            session=async_session,
            ticket_id="T-005",
            requested_priority=PriorityLevel.LOW,
            justification="Requesting downgrade after initial investigation",
            requested_by="agent@example.com",
        )

        rejected = await reject_override(
            session=async_session,
            override_id=override.id,
            rejected_by="supervisor@example.com",
            reason="Critical ticket must remain critical per policy",
        )
        assert rejected.status == "rejected"
        assert rejected.rejection_reason is not None

    @pytest.mark.asyncio
    async def test_reject_non_pending_raises(self, async_session: AsyncSession) -> None:
        await _create_ticket(async_session, "T-006", "low")
        override = await request_override(
            session=async_session,
            ticket_id="T-006",
            requested_priority=PriorityLevel.HIGH,
            justification="New evidence shows this is urgent matter",
            requested_by="agent@example.com",
        )
        # Already applied (upgrade)
        with pytest.raises(OverrideError, match="cannot reject"):
            await reject_override(
                session=async_session,
                override_id=override.id,
                rejected_by="supervisor@example.com",
                reason="Cannot reject already applied override",
            )
