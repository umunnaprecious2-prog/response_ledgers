"""Tests for AI classification wrapper with bounded adjustment."""

from __future__ import annotations

import json
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from response_ledger.ai.classifier import (
    AIClassificationResult,
    _clamp,
    classify_ticket,
    fallback_result,
)


class TestClamp:
    """Tests for the clamping function."""

    def test_within_bounds(self) -> None:
        assert _clamp(0.1, 0.3) == 0.1

    def test_exceeds_positive_cap(self) -> None:
        assert _clamp(0.5, 0.3) == 0.3

    def test_exceeds_negative_cap(self) -> None:
        assert _clamp(-0.5, 0.3) == -0.3

    def test_exactly_at_cap(self) -> None:
        assert _clamp(0.3, 0.3) == 0.3

    def test_zero(self) -> None:
        assert _clamp(0.0, 0.3) == 0.0


class TestFallbackResult:
    """Tests for fallback result."""

    def test_fallback_is_neutral(self) -> None:
        result = fallback_result()
        assert result.raw_adjustment == 0.0
        assert result.capped_adjustment == 0.0
        assert result.confidence == 0.0
        assert result.fallback_used is True
        assert result.model == "fallback"

    def test_fallback_as_dict(self) -> None:
        result = fallback_result()
        d = result.as_dict()
        assert d["fallback_used"] is True
        assert d["capped_adjustment"] == 0.0


class TestClassifyTicket:
    """Tests for AI classification with mocked OpenAI client."""

    @pytest.mark.asyncio
    async def test_successful_classification(self) -> None:
        mock_response = MagicMock()
        mock_response.choices = [MagicMock()]
        mock_response.choices[0].message.content = json.dumps({
            "adjustment": 0.2,
            "confidence": 0.85,
            "reasoning": "Financial fraud indicators present",
        })

        mock_client = AsyncMock()
        mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

        with patch("response_ledger.ai.classifier.AsyncOpenAI", return_value=mock_client):
            result = await classify_ticket(
                subject="Unauthorized charge on account",
                tags=["billing", "fraud"],
                api_key="test-key",
                model="gpt-4o-mini",
                adjustment_cap=0.3,
            )

        assert result.raw_adjustment == 0.2
        assert result.capped_adjustment == 0.2
        assert result.confidence == 0.85
        assert result.fallback_used is False

    @pytest.mark.asyncio
    async def test_adjustment_capped(self) -> None:
        mock_response = MagicMock()
        mock_response.choices = [MagicMock()]
        mock_response.choices[0].message.content = json.dumps({
            "adjustment": 0.9,
            "confidence": 0.7,
            "reasoning": "Very high urgency",
        })

        mock_client = AsyncMock()
        mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

        with patch("response_ledger.ai.classifier.AsyncOpenAI", return_value=mock_client):
            result = await classify_ticket(
                subject="test",
                tags=[],
                api_key="test-key",
                adjustment_cap=0.3,
            )

        assert result.raw_adjustment == 0.9
        assert result.capped_adjustment == 0.3  # Capped

    @pytest.mark.asyncio
    async def test_negative_adjustment_capped(self) -> None:
        mock_response = MagicMock()
        mock_response.choices = [MagicMock()]
        mock_response.choices[0].message.content = json.dumps({
            "adjustment": -0.8,
            "confidence": 0.6,
            "reasoning": "Low priority",
        })

        mock_client = AsyncMock()
        mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

        with patch("response_ledger.ai.classifier.AsyncOpenAI", return_value=mock_client):
            result = await classify_ticket(
                subject="test",
                tags=[],
                api_key="test-key",
                adjustment_cap=0.3,
            )

        assert result.capped_adjustment == -0.3  # Capped at negative bound

    @pytest.mark.asyncio
    async def test_api_failure_returns_fallback(self) -> None:
        mock_client = AsyncMock()
        mock_client.chat.completions.create = AsyncMock(
            side_effect=Exception("API Error")
        )

        with patch("response_ledger.ai.classifier.AsyncOpenAI", return_value=mock_client):
            result = await classify_ticket(
                subject="test",
                tags=[],
                api_key="test-key",
            )

        assert result.fallback_used is True
        assert result.capped_adjustment == 0.0

    @pytest.mark.asyncio
    async def test_invalid_json_returns_fallback(self) -> None:
        mock_response = MagicMock()
        mock_response.choices = [MagicMock()]
        mock_response.choices[0].message.content = "not valid json"

        mock_client = AsyncMock()
        mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

        with patch("response_ledger.ai.classifier.AsyncOpenAI", return_value=mock_client):
            result = await classify_ticket(
                subject="test",
                tags=[],
                api_key="test-key",
            )

        assert result.fallback_used is True

    @pytest.mark.asyncio
    async def test_confidence_clamped_to_valid_range(self) -> None:
        mock_response = MagicMock()
        mock_response.choices = [MagicMock()]
        mock_response.choices[0].message.content = json.dumps({
            "adjustment": 0.1,
            "confidence": 1.5,
            "reasoning": "test",
        })

        mock_client = AsyncMock()
        mock_client.chat.completions.create = AsyncMock(return_value=mock_response)

        with patch("response_ledger.ai.classifier.AsyncOpenAI", return_value=mock_client):
            result = await classify_ticket(
                subject="test",
                tags=[],
                api_key="test-key",
            )

        assert result.confidence == 1.0
