"""Zendesk API client with retry and exponential backoff.

Updates ticket priority field and adds internal notes with scoring breakdown.
If Zendesk API fails, retries with exponential backoff.
Scoring state is never lost due to integration failures.
"""

from __future__ import annotations

from typing import Any

import httpx
import structlog
from tenacity import (
    RetryError,
    retry,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

logger = structlog.get_logger()


class ZendeskClientError(Exception):
    """Raised when Zendesk API call fails after retries."""


class ZendeskClient:
    """Client for Zendesk API interactions."""

    def __init__(
        self,
        subdomain: str,
        email: str,
        api_token: str,
        max_retries: int = 5,
        retry_base_delay: float = 1.0,
    ) -> None:
        self._base_url = f"https://{subdomain}.zendesk.com/api/v2"
        self._auth = (f"{email}/token", api_token)
        self._max_retries = max_retries
        self._retry_base_delay = retry_base_delay

    async def update_ticket_priority(
        self,
        ticket_id: str,
        priority: str,
    ) -> dict[str, Any]:
        """Update the priority field on a Zendesk ticket.

        Retries with exponential backoff on transient failures.
        """
        url = f"{self._base_url}/tickets/{ticket_id}.json"
        payload = {"ticket": {"priority": priority}}

        @retry(
            retry=retry_if_exception_type((httpx.HTTPStatusError, httpx.TransportError)),
            stop=stop_after_attempt(self._max_retries),
            wait=wait_exponential(multiplier=self._retry_base_delay, min=1, max=60),
            reraise=True,
        )
        async def _do_update() -> dict[str, Any]:
            async with httpx.AsyncClient() as client:
                response = await client.put(
                    url,
                    json=payload,
                    auth=self._auth,
                    timeout=30.0,
                )
                response.raise_for_status()
                return response.json()  # type: ignore[no-any-return]

        try:
            result = await _do_update()
            logger.info(
                "zendesk_priority_updated",
                ticket_id=ticket_id,
                priority=priority,
            )
            return result
        except RetryError as exc:
            logger.error(
                "zendesk_update_failed_after_retries",
                ticket_id=ticket_id,
                max_retries=self._max_retries,
                error=str(exc),
            )
            raise ZendeskClientError(
                f"Failed to update ticket {ticket_id} after {self._max_retries} retries"
            ) from exc

    async def add_internal_note(
        self,
        ticket_id: str,
        body: str,
    ) -> dict[str, Any]:
        """Add an internal note to a Zendesk ticket with scoring breakdown.

        SECURITY: The body must contain only metadata, never sensitive complaint text.
        """
        url = f"{self._base_url}/tickets/{ticket_id}.json"
        payload = {
            "ticket": {
                "comment": {
                    "body": body,
                    "public": False,
                }
            }
        }

        @retry(
            retry=retry_if_exception_type((httpx.HTTPStatusError, httpx.TransportError)),
            stop=stop_after_attempt(self._max_retries),
            wait=wait_exponential(multiplier=self._retry_base_delay, min=1, max=60),
            reraise=True,
        )
        async def _do_note() -> dict[str, Any]:
            async with httpx.AsyncClient() as client:
                response = await client.put(
                    url,
                    json=payload,
                    auth=self._auth,
                    timeout=30.0,
                )
                response.raise_for_status()
                return response.json()  # type: ignore[no-any-return]

        try:
            result = await _do_note()
            logger.info("zendesk_note_added", ticket_id=ticket_id)
            return result
        except RetryError as exc:
            logger.error(
                "zendesk_note_failed_after_retries",
                ticket_id=ticket_id,
                error=str(exc),
            )
            raise ZendeskClientError(
                f"Failed to add note to ticket {ticket_id} after {self._max_retries} retries"
            ) from exc

    def format_scoring_note(
        self,
        scoring_event_id: str,
        priority: str,
        score: float,
        rule_breakdown: dict[str, float],
        ai_used: bool,
        guardrail_applied: bool,
        guardrail_reason: str | None,
    ) -> str:
        """Format a scoring breakdown for Zendesk internal note.

        SECURITY: Contains only metadata, no complaint text.
        """
        lines = [
            "--- Response Ledger Scoring ---",
            f"Event ID: {scoring_event_id}",
            f"Priority: {priority.upper()}",
            f"Score: {score:.4f}",
            "",
            "Rule Breakdown:",
        ]
        for rule, weight in rule_breakdown.items():
            lines.append(f"  {rule}: {weight:.4f}")

        lines.append(f"\nAI Classification: {'Active' if not ai_used else 'Fallback (rule-only)'}")

        if guardrail_applied:
            lines.append(f"Guardrail Applied: {guardrail_reason}")

        lines.append("--- End Scoring ---")
        return "\n".join(lines)
    async def get_user(self, user_id: str) -> dict[str, Any]:
        """Fetch a Zendesk user by ID. Returns user dict with name, email, etc."""
        url = f"{self._base_url}/users/{user_id}.json"

        async def _fetch_user() -> dict[str, Any]:
            async with httpx.AsyncClient() as client:
                response = await client.get(url, auth=self._auth, timeout=15.0)
                response.raise_for_status()
                data = response.json()
                return data.get("user", {})  # type: ignore[no-any-return]

        try:
            return await _fetch_user()
        except Exception as exc:
            logger.warning("zendesk_user_fetch_failed", user_id=user_id, error=str(exc))
            return {}

    async def get_ticket_conversation(self, ticket_id: str) -> list[dict[str, Any]]:
        """Fetch full conversation thread for a ticket from Zendesk.

        Returns list of comments (chronological order) with author details.
        Does NOT store full conversation in database — caller decides storage.
        """
        url = f"{self._base_url}/tickets/{ticket_id}/comments.json"

        @retry(
            retry=retry_if_exception_type((httpx.HTTPStatusError, httpx.TransportError)),
            stop=stop_after_attempt(self._max_retries),
            wait=wait_exponential(multiplier=self._retry_base_delay, min=1, max=60),
            reraise=True,
        )
        async def _fetch_comments() -> list[dict[str, Any]]:
            async with httpx.AsyncClient() as client:
                response = await client.get(
                    url,
                    auth=self._auth,
                    timeout=30.0,
                )
                response.raise_for_status()
                data = response.json()
                return data.get("comments", [])  # type: ignore[no-any-return]

        try:
            comments = await _fetch_comments()
            logger.info(
                "zendesk_conversation_fetched",
                ticket_id=ticket_id,
                comment_count=len(comments),
            )
            return comments
        except RetryError as exc:
            logger.error(
                "zendesk_fetch_conversation_failed",
                ticket_id=ticket_id,
                error=str(exc),
            )
            raise ZendeskClientError(
                f"Failed to fetch conversation for ticket {ticket_id} after {self._max_retries} retries"
            ) from exc

    async def add_public_comment(
        self,
        ticket_id: str,
        body: str,
    ) -> dict[str, Any]:
        """Add a public comment (reply) to a ticket.

        Public comments are visible to customers.
        """
        url = f"{self._base_url}/tickets/{ticket_id}.json"
        payload = {
            "ticket": {
                "comment": {
                    "body": body,
                    "public": True,
                }
            }
        }

        @retry(
            retry=retry_if_exception_type((httpx.HTTPStatusError, httpx.TransportError)),
            stop=stop_after_attempt(self._max_retries),
            wait=wait_exponential(multiplier=self._retry_base_delay, min=1, max=60),
            reraise=True,
        )
        async def _post_comment() -> dict[str, Any]:
            async with httpx.AsyncClient() as client:
                response = await client.put(
                    url,
                    json=payload,
                    auth=self._auth,
                    timeout=30.0,
                )
                response.raise_for_status()
                return response.json()  # type: ignore[no-any-return]

        try:
            result = await _post_comment()
            logger.info("zendesk_public_comment_added", ticket_id=ticket_id)
            return result
        except RetryError as exc:
            logger.error(
                "zendesk_add_comment_failed",
                ticket_id=ticket_id,
                error=str(exc),
            )
            raise ZendeskClientError(
                f"Failed to add comment to ticket {ticket_id} after {self._max_retries} retries"
            ) from exc

    async def update_ticket_status(
        self,
        ticket_id: str,
        status: str,
    ) -> dict[str, Any]:
        """Update ticket status (open, pending, solved, closed).

        Only valid statuses are accepted.
        """
        valid_statuses = {"open", "pending", "solved", "closed"}
        if status.lower() not in valid_statuses:
            raise ValueError(f"Invalid status: {status}. Must be one of {valid_statuses}")

        url = f"{self._base_url}/tickets/{ticket_id}.json"
        payload = {"ticket": {"status": status.lower()}}

        @retry(
            retry=retry_if_exception_type((httpx.HTTPStatusError, httpx.TransportError)),
            stop=stop_after_attempt(self._max_retries),
            wait=wait_exponential(multiplier=self._retry_base_delay, min=1, max=60),
            reraise=True,
        )
        async def _update_status() -> dict[str, Any]:
            async with httpx.AsyncClient() as client:
                response = await client.put(
                    url,
                    json=payload,
                    auth=self._auth,
                    timeout=30.0,
                )
                response.raise_for_status()
                return response.json()  # type: ignore[no-any-return]

        try:
            result = await _update_status()
            logger.info(
                "zendesk_status_updated",
                ticket_id=ticket_id,
                status=status,
            )
            return result
        except RetryError as exc:
            logger.error(
                "zendesk_update_status_failed",
                ticket_id=ticket_id,
                status=status,
                error=str(exc),
            )
            raise ZendeskClientError(
                f"Failed to update status for ticket {ticket_id} after {self._max_retries} retries"
            ) from exc