"""Tests for API routes — integration tests using TestClient."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import AsyncGenerator

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from response_ledger.api.dependencies import set_session_factory
from response_ledger.main import app
from response_ledger.models.database import Base, OverrideRequest, PolicyVersion, Ticket


@pytest.fixture
async def test_db() -> AsyncGenerator[async_sessionmaker, None]:  # type: ignore[type-arg]
    """Set up an in-memory test database."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(engine, expire_on_commit=False)
    set_session_factory(factory)
    yield factory

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


@pytest.fixture
async def client(test_db: async_sessionmaker) -> AsyncGenerator[AsyncClient, None]:  # type: ignore[type-arg]
    """Create an async test client."""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest.fixture
async def seeded_db(test_db: async_sessionmaker) -> async_sessionmaker:  # type: ignore[type-arg]
    """Seed the database with test data."""
    async with test_db() as session:
        async with session.begin():
            # Create policy
            policy = PolicyVersion(
                id="policy-1",
                version="1.0.0-test",
                rule_weights={"financial_keyword": 0.3, "escalation_tag": 0.2},
                guardrail_config={"prevent_critical_downgrade": True},
                is_active=True,
                activated_at=datetime.now(timezone.utc),
            )
            session.add(policy)

            # Create tickets
            for i, (priority, minutes_ago) in enumerate([
                ("critical", 60), ("high", 30), ("medium", 10), ("low", 5),
            ]):
                ticket = Ticket(
                    id=f"T-{i+1:03d}",
                    zendesk_ticket_id=f"T-{i+1:03d}",
                    status="open",
                    current_priority=priority,
                    current_score=0.5,
                    created_at=datetime.now(timezone.utc),
                )
                session.add(ticket)

    return test_db


class TestHealthEndpoint:
    """Tests for health check."""

    @pytest.mark.asyncio
    async def test_health(self, client: AsyncClient) -> None:
        response = await client.get("/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert "version" in data


class TestTicketEndpoints:
    """Tests for ticket routes."""

    @pytest.mark.asyncio
    async def test_list_tickets_empty(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/tickets")
        assert response.status_code == 200
        data = response.json()
        assert data["items"] == []
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_list_tickets_with_data(
        self, client: AsyncClient, seeded_db: async_sessionmaker  # type: ignore[type-arg]
    ) -> None:
        response = await client.get("/api/v1/tickets")
        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 4

    @pytest.mark.asyncio
    async def test_list_tickets_filter_priority(
        self, client: AsyncClient, seeded_db: async_sessionmaker  # type: ignore[type-arg]
    ) -> None:
        response = await client.get("/api/v1/tickets?priority=critical")
        assert response.status_code == 200
        data = response.json()
        assert all(t["priority"] == "critical" for t in data["items"])

    @pytest.mark.asyncio
    async def test_get_ticket_not_found(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/tickets/NONEXISTENT")
        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_get_ticket(
        self, client: AsyncClient, seeded_db: async_sessionmaker  # type: ignore[type-arg]
    ) -> None:
        response = await client.get("/api/v1/tickets/T-001")
        assert response.status_code == 200
        data = response.json()
        assert data["ticket_id"] == "T-001"

    @pytest.mark.asyncio
    async def test_get_scoring_events_not_found(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/tickets/NONEXISTENT/scoring-events")
        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_get_ticket_conversation_not_found(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/tickets/NONEXISTENT/conversation")
        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_get_ticket_conversation_zendesk_error(
        self, client: AsyncClient, seeded_db: async_sessionmaker, monkeypatch  # type: ignore[type-arg]
    ) -> None:
        """Test conversation endpoint when Zendesk API fails."""
        from response_ledger.integration.zendesk_client import ZendeskClient, ZendeskClientError

        async def mock_get_conversation(ticket_id: str) -> list:  # type: ignore[type-arg]
            raise ZendeskClientError("Zendesk API unavailable")

        monkeypatch.setattr(ZendeskClient, "get_ticket_conversation", mock_get_conversation)
        response = await client.get("/api/v1/tickets/T-001/conversation")
        assert response.status_code == 503

    @pytest.mark.asyncio
    async def test_post_reply_not_found(self, client: AsyncClient) -> None:
        response = await client.post(
            "/api/v1/tickets/NONEXISTENT/reply",
            json={
                "body": "This is a reply",
                "public": True,
                "replied_by": "agent@test.com",
            },
        )
        assert response.status_code == 404

    @pytest.mark.asyncio
    async def test_post_reply_zendesk_error(
        self, client: AsyncClient, seeded_db: async_sessionmaker, monkeypatch  # type: ignore[type-arg]
    ) -> None:
        """Test reply endpoint when Zendesk API fails."""
        from response_ledger.integration.zendesk_client import ZendeskClient, ZendeskClientError

        async def mock_add_public_comment(
            self: ZendeskClient, ticket_id: str, body: str  # type: ignore[no-untyped-def]
        ) -> dict:  # type: ignore[type-arg]
            raise ZendeskClientError("Zendesk API unavailable")

        monkeypatch.setattr(
            ZendeskClient, "add_public_comment", mock_add_public_comment
        )
        response = await client.post(
            "/api/v1/tickets/T-001/reply",
            json={
                "body": "This is a reply",
                "public": True,
                "replied_by": "agent@test.com",
            },
        )
        assert response.status_code == 503


class TestOverrideEndpoints:
    """Tests for override routes."""

    @pytest.mark.asyncio
    async def test_create_upgrade_override(
        self, client: AsyncClient, seeded_db: async_sessionmaker  # type: ignore[type-arg]
    ) -> None:
        response = await client.post(
            "/api/v1/overrides",
            json={
                "ticket_id": "T-003",
                "requested_priority": "high",
                "justification": "Customer called to escalate this ticket urgently",
                "requested_by": "agent@test.com",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["status"] == "applied"
        assert data["is_downgrade"] is False

    @pytest.mark.asyncio
    async def test_create_downgrade_override_pending(
        self, client: AsyncClient, seeded_db: async_sessionmaker  # type: ignore[type-arg]
    ) -> None:
        response = await client.post(
            "/api/v1/overrides",
            json={
                "ticket_id": "T-001",
                "requested_priority": "low",
                "justification": "Verified non-issue after thorough investigation",
                "requested_by": "agent@test.com",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["status"] == "pending"
        assert data["is_downgrade"] is True

    @pytest.mark.asyncio
    async def test_list_overrides_empty(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/overrides")
        assert response.status_code == 200
        data = response.json()
        assert data["total"] == 0

    @pytest.mark.asyncio
    async def test_override_ticket_not_found(self, client: AsyncClient) -> None:
        response = await client.post(
            "/api/v1/overrides",
            json={
                "ticket_id": "NONEXISTENT",
                "requested_priority": "high",
                "justification": "This should fail because ticket doesn't exist",
                "requested_by": "agent@test.com",
            },
        )
        assert response.status_code == 404


class TestPolicyEndpoints:
    """Tests for policy routes."""

    @pytest.mark.asyncio
    async def test_list_policies(
        self, client: AsyncClient, seeded_db: async_sessionmaker  # type: ignore[type-arg]
    ) -> None:
        response = await client.get("/api/v1/policies")
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1

    @pytest.mark.asyncio
    async def test_create_policy(self, client: AsyncClient) -> None:
        response = await client.post(
            "/api/v1/policies",
            json={
                "version": "2.0.0",
                "description": "Updated policy",
                "rule_weights": {"financial_keyword": 0.4, "escalation_tag": 0.3},
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["version"] == "2.0.0"
        assert data["is_active"] is False

    @pytest.mark.asyncio
    async def test_create_duplicate_policy_fails(self, client: AsyncClient) -> None:
        await client.post(
            "/api/v1/policies",
            json={"version": "dup-1", "rule_weights": {"a": 1.0}},
        )
        response = await client.post(
            "/api/v1/policies",
            json={"version": "dup-1", "rule_weights": {"a": 1.0}},
        )
        assert response.status_code == 400


class TestSlaEndpoints:
    """Tests for SLA routes."""

    @pytest.mark.asyncio
    async def test_sla_status_empty(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/sla/status")
        assert response.status_code == 200
        data = response.json()
        assert data["total_open"] == 0

    @pytest.mark.asyncio
    async def test_sla_breaches(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/sla/breaches")
        assert response.status_code == 200


class TestDashboardEndpoints:
    """Tests for dashboard routes."""

    @pytest.mark.asyncio
    async def test_priority_heatmap(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/dashboard/priority-heatmap")
        assert response.status_code == 200
        data = response.json()
        assert "distribution" in data

    @pytest.mark.asyncio
    async def test_override_feed(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/dashboard/override-feed")
        assert response.status_code == 200

    @pytest.mark.asyncio
    async def test_decision_log(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/dashboard/decision-log")
        assert response.status_code == 200
        data = response.json()
        assert "items" in data
        assert "total" in data

    @pytest.mark.asyncio
    async def test_metrics(self, client: AsyncClient) -> None:
        response = await client.get("/api/v1/dashboard/metrics")
        assert response.status_code == 200
        data = response.json()
        assert "total_tickets_scored" in data
