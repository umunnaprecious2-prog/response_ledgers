"""Tests for the state engine — rolling window metrics and multipliers."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.models.database import CustomerState, SystemState
from response_ledger.state.engine import (
    _compute_decay,
    compute_customer_multiplier,
    compute_state_multipliers,
    compute_system_multiplier,
    get_customer_state,
    update_customer_state,
)


class TestComputeDecay:
    """Tests for decay function."""

    def test_within_window_no_decay(self) -> None:
        assert _compute_decay(15.0) == 1.0
        assert _compute_decay(30.0) == 1.0

    def test_beyond_window_decays(self) -> None:
        result = _compute_decay(45.0)
        assert 0.0 < result < 1.0

    def test_far_beyond_window_near_zero(self) -> None:
        result = _compute_decay(120.0)
        assert result < 0.1

    def test_zero_days(self) -> None:
        assert _compute_decay(0.0) == 1.0


class TestCustomerMultiplier:
    """Tests for customer state multiplier computation."""

    def test_zero_complaints_returns_base(self) -> None:
        result = compute_customer_multiplier(
            complaint_count_30d=0,
            escalation_count_30d=0,
            last_complaint_at=datetime.now(timezone.utc),
        )
        assert result == 1.0

    def test_complaints_increase_multiplier(self) -> None:
        result = compute_customer_multiplier(
            complaint_count_30d=5,
            escalation_count_30d=0,
            last_complaint_at=datetime.now(timezone.utc),
        )
        assert result > 1.0

    def test_escalations_increase_multiplier(self) -> None:
        result = compute_customer_multiplier(
            complaint_count_30d=0,
            escalation_count_30d=2,
            last_complaint_at=datetime.now(timezone.utc),
        )
        assert result > 1.0

    def test_multiplier_capped(self) -> None:
        result = compute_customer_multiplier(
            complaint_count_30d=100,
            escalation_count_30d=100,
            last_complaint_at=datetime.now(timezone.utc),
            max_multiplier=1.5,
        )
        assert result == 1.5

    def test_old_complaint_decayed(self) -> None:
        old_time = datetime.now(timezone.utc) - timedelta(days=60)
        result = compute_customer_multiplier(
            complaint_count_30d=5,
            escalation_count_30d=2,
            last_complaint_at=old_time,
        )
        recent_result = compute_customer_multiplier(
            complaint_count_30d=5,
            escalation_count_30d=2,
            last_complaint_at=datetime.now(timezone.utc),
        )
        assert result < recent_result

    def test_none_last_complaint(self) -> None:
        result = compute_customer_multiplier(
            complaint_count_30d=3,
            escalation_count_30d=0,
            last_complaint_at=None,
        )
        assert result > 1.0


class TestSystemMultiplier:
    """Tests for system state multiplier computation."""

    def test_zero_load_returns_base(self) -> None:
        result = compute_system_multiplier(
            open_ticket_ratio=0.0,
            breach_rate=0.0,
        )
        assert result == 1.0

    def test_high_load_increases_multiplier(self) -> None:
        result = compute_system_multiplier(
            open_ticket_ratio=0.8,
            breach_rate=0.0,
        )
        assert result > 1.0

    def test_high_breach_rate_increases_multiplier(self) -> None:
        result = compute_system_multiplier(
            open_ticket_ratio=0.0,
            breach_rate=0.8,
        )
        assert result > 1.0

    def test_multiplier_capped(self) -> None:
        result = compute_system_multiplier(
            open_ticket_ratio=1.0,
            breach_rate=1.0,
            max_multiplier=1.5,
        )
        assert result == 1.5


class TestUpdateCustomerState:
    """Tests for database customer state operations."""

    @pytest.mark.asyncio
    async def test_create_new_customer_state(self, async_session: AsyncSession) -> None:
        state = await update_customer_state(async_session, "CUST-001")
        assert state.customer_id == "CUST-001"
        assert state.complaint_count_30d == 1
        assert state.computed_multiplier >= 1.0

    @pytest.mark.asyncio
    async def test_increment_existing_customer_state(self, async_session: AsyncSession) -> None:
        await update_customer_state(async_session, "CUST-002")
        state = await update_customer_state(async_session, "CUST-002")
        assert state.complaint_count_30d == 2

    @pytest.mark.asyncio
    async def test_get_nonexistent_customer(self, async_session: AsyncSession) -> None:
        state = await get_customer_state(async_session, "DOES-NOT-EXIST")
        assert state is None


class TestComputeStateMultipliers:
    """Tests for combined state multiplier computation."""

    @pytest.mark.asyncio
    async def test_no_state_returns_base(self, async_session: AsyncSession) -> None:
        result = await compute_state_multipliers(async_session, customer_id=None)
        assert result.customer_multiplier == 1.0
        assert result.combined >= 1.0

    @pytest.mark.asyncio
    async def test_with_customer_state(self, async_session: AsyncSession) -> None:
        await update_customer_state(async_session, "CUST-003")
        await update_customer_state(async_session, "CUST-003")
        await update_customer_state(async_session, "CUST-003")

        result = await compute_state_multipliers(async_session, "CUST-003")
        assert result.customer_multiplier > 1.0

    @pytest.mark.asyncio
    async def test_as_dict(self, async_session: AsyncSession) -> None:
        result = await compute_state_multipliers(async_session, customer_id=None)
        d = result.as_dict()
        assert "customer_multiplier" in d
        assert "system_multiplier" in d
        assert "combined" in d
