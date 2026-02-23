"""Tests for Zendesk integration client (mocked)."""

from __future__ import annotations

from unittest.mock import AsyncMock, patch

import httpx
import pytest

from response_ledger.integration.zendesk_client import (
    ZendeskClient,
    ZendeskClientError,
)


@pytest.fixture
def zendesk_client() -> ZendeskClient:
    """Create a test Zendesk client."""
    return ZendeskClient(
        subdomain="test-company",
        email="agent@test.com",
        api_token="test-token",
        max_retries=2,
        retry_base_delay=0.01,
    )


class TestUpdateTicketPriority:
    """Tests for priority update via Zendesk API."""

    @pytest.mark.asyncio
    async def test_successful_update(self, zendesk_client: ZendeskClient) -> None:
        mock_response = httpx.Response(
            200,
            json={"ticket": {"id": "123", "priority": "high"}},
            request=httpx.Request("PUT", "https://test.zendesk.com"),
        )

        with patch("response_ledger.integration.zendesk_client.httpx.AsyncClient") as mock_cls:
            mock_client = AsyncMock()
            mock_client.put = AsyncMock(return_value=mock_response)
            mock_client.__aenter__ = AsyncMock(return_value=mock_client)
            mock_client.__aexit__ = AsyncMock(return_value=None)
            mock_cls.return_value = mock_client

            result = await zendesk_client.update_ticket_priority("123", "high")
            assert result["ticket"]["priority"] == "high"

    @pytest.mark.asyncio
    async def test_retries_on_failure(self, zendesk_client: ZendeskClient) -> None:
        error_response = httpx.Response(
            500,
            request=httpx.Request("PUT", "https://test.zendesk.com"),
        )

        with patch("response_ledger.integration.zendesk_client.httpx.AsyncClient") as mock_cls:
            mock_client = AsyncMock()
            mock_client.put = AsyncMock(side_effect=httpx.HTTPStatusError(
                "Server Error", request=error_response.request, response=error_response
            ))
            mock_client.__aenter__ = AsyncMock(return_value=mock_client)
            mock_client.__aexit__ = AsyncMock(return_value=None)
            mock_cls.return_value = mock_client

            with pytest.raises(ZendeskClientError, match="Failed to update"):
                await zendesk_client.update_ticket_priority("123", "high")


class TestAddInternalNote:
    """Tests for adding internal notes."""

    @pytest.mark.asyncio
    async def test_successful_note(self, zendesk_client: ZendeskClient) -> None:
        mock_response = httpx.Response(
            200,
            json={"ticket": {"id": "123"}},
            request=httpx.Request("PUT", "https://test.zendesk.com"),
        )

        with patch("response_ledger.integration.zendesk_client.httpx.AsyncClient") as mock_cls:
            mock_client = AsyncMock()
            mock_client.put = AsyncMock(return_value=mock_response)
            mock_client.__aenter__ = AsyncMock(return_value=mock_client)
            mock_client.__aexit__ = AsyncMock(return_value=None)
            mock_cls.return_value = mock_client

            result = await zendesk_client.add_internal_note("123", "Scoring note")
            assert "ticket" in result

    @pytest.mark.asyncio
    async def test_note_retries_on_failure(self, zendesk_client: ZendeskClient) -> None:
        error_response = httpx.Response(
            503,
            request=httpx.Request("PUT", "https://test.zendesk.com"),
        )

        with patch("response_ledger.integration.zendesk_client.httpx.AsyncClient") as mock_cls:
            mock_client = AsyncMock()
            mock_client.put = AsyncMock(side_effect=httpx.HTTPStatusError(
                "Service Unavailable", request=error_response.request, response=error_response
            ))
            mock_client.__aenter__ = AsyncMock(return_value=mock_client)
            mock_client.__aexit__ = AsyncMock(return_value=None)
            mock_cls.return_value = mock_client

            with pytest.raises(ZendeskClientError, match="Failed to add note"):
                await zendesk_client.add_internal_note("123", "Scoring note")


class TestFormatScoringNote:
    """Tests for scoring note formatting."""

    def test_format_contains_metadata_only(self) -> None:
        client = ZendeskClient("test", "test@test.com", "token")
        note = client.format_scoring_note(
            scoring_event_id="evt-123",
            priority="high",
            score=0.72,
            rule_breakdown={"financial_keyword": 0.15, "escalation_tag": 0.1},
            ai_used=False,
            guardrail_applied=True,
            guardrail_reason="Financial threshold exceeded",
        )
        assert "evt-123" in note
        assert "HIGH" in note
        assert "financial_keyword" in note
        assert "Guardrail Applied" in note

    def test_format_without_guardrail(self) -> None:
        client = ZendeskClient("test", "test@test.com", "token")
        note = client.format_scoring_note(
            scoring_event_id="evt-456",
            priority="low",
            score=0.15,
            rule_breakdown={"channel_urgency": 0.02},
            ai_used=True,
            guardrail_applied=False,
            guardrail_reason=None,
        )
        assert "Guardrail Applied" not in note
