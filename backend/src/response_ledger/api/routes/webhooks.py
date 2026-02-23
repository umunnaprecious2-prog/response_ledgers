"""Zendesk webhook ingestion routes.

Webhook handler validates payload and enqueues scoring task.
Falls back to synchronous execution when Celery/Redis is unavailable.
"""

from __future__ import annotations

import json
import uuid

from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import JSONResponse
import structlog

from response_ledger.api.schemas import WebhookAcceptedResponse, ZendeskWebhookPayload
from response_ledger.config.settings import Settings, get_settings
from response_ledger.tasks.scoring import _score_ticket_async

logger = structlog.get_logger()
router = APIRouter(prefix="/api/v1/webhooks", tags=["webhooks"])


def _celery_available() -> bool:
    """Check if Celery broker is reachable without blocking."""
    try:
        import socket

        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(0.5)
        result = sock.connect_ex(("localhost", 6379))
        sock.close()
        return result == 0
    except Exception:
        return False


def _normalize_zendesk_payload(raw: dict) -> dict:
    """Map various Zendesk webhook payload formats to our schema.
    
    Always normalizes ticket_tags from string/list to list[str],
    even if payload is already partially in our format.
    """
    # Start with raw data as base
    normalized: dict = raw.copy()

    # ticket_id: try multiple possible field names
    if "ticket_id" not in normalized:
        for key in ("id", "ticket.id"):
            if key in raw:
                normalized["ticket_id"] = str(raw[key])
                break

    # event_type: default to ticket.created if not present
    if "event_type" not in normalized:
        normalized["event_type"] = raw.get("event", "ticket.created")

    # ticket_subject
    if "ticket_subject" not in normalized:
        for key in ("subject", "title", "ticket.title"):
            if key in raw:
                normalized["ticket_subject"] = raw[key]
                break

    # ticket_description
    if "ticket_description" not in normalized:
        for key in ("description", "ticket.description"):
            if key in raw:
                normalized["ticket_description"] = raw[key]
                break

    # ticket_status
    if "ticket_status" not in normalized:
        for key in ("status", "ticket.status"):
            if key in raw:
                normalized["ticket_status"] = raw[key]
                break

    # ticket_tags — ALWAYS normalize: could be empty string, "tag1 tag2", or list
    ticket_tags_val = normalized.get("ticket_tags")
    if ticket_tags_val is not None:
        if isinstance(ticket_tags_val, str):
            # Handle empty string or space-separated tags
            normalized["ticket_tags"] = [t.strip() for t in ticket_tags_val.split() if t.strip()]
        elif isinstance(ticket_tags_val, list):
            normalized["ticket_tags"] = ticket_tags_val
    else:
        # Try alternative field names
        for key in ("tags", "ticket.tags"):
            if key in raw:
                val = raw[key]
                if isinstance(val, str):
                    normalized["ticket_tags"] = [t.strip() for t in val.split() if t.strip()]
                elif isinstance(val, list):
                    normalized["ticket_tags"] = val
                break

    # requester_id / customer_id
    if "requester_id" not in normalized:
        for key in ("requester.id",):
            if key in raw:
                normalized["requester_id"] = str(raw[key])
                break
    if "customer_id" not in normalized:
        for key in ("requester.id",):
            if key in raw:
                normalized["customer_id"] = str(raw[key])
                break

    return normalized


@router.post(
    "/zendesk",
    status_code=status.HTTP_202_ACCEPTED,
)
async def ingest_zendesk_webhook(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> JSONResponse:
    """Receive Zendesk ticket webhook events and enqueue scoring."""
    # Read raw body and log it for debugging
    body = await request.body()
    raw_text = body.decode("utf-8", errors="replace")
    logger.info("webhook_raw_payload", raw_body=raw_text)

    try:
        raw_data = json.loads(body)
    except Exception:
        logger.error("webhook_invalid_json", raw_body=raw_text)
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={"status": "error", "detail": "Invalid JSON"},
        )

    # Normalize to our expected format
    normalized = _normalize_zendesk_payload(raw_data)
    logger.info("webhook_normalized", payload=normalized)

    # Validate required fields
    if "ticket_id" not in normalized:
        logger.error("webhook_missing_ticket_id", payload=normalized)
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={"status": "error", "detail": "Could not extract ticket_id from payload"},
        )

    # Parse into our schema
    payload = ZendeskWebhookPayload(**normalized)

    if settings.environment != "development" and _celery_available():
        from response_ledger.tasks.scoring import score_ticket_task

        task = score_ticket_task.delay(
            ticket_id=payload.ticket_id,
            subject=payload.ticket_subject or "",
            tags=payload.ticket_tags,
            customer_id=payload.customer_id,
            requester_id=payload.requester_id,
            description=payload.ticket_description,
            event_type=payload.event_type,
        )
        task_id = task.id
    else:
        logger.info("scoring_sync", msg="Running scoring synchronously (dev mode)")
        result = await _score_ticket_async(
            ticket_id=payload.ticket_id,
            subject=payload.ticket_subject or "",
            tags=payload.ticket_tags,
            customer_id=payload.customer_id,
            requester_id=payload.requester_id,
            description=payload.ticket_description,
            event_type=payload.event_type,
        )
        task_id = result.get("scoring_event_id", str(uuid.uuid4()))

    logger.info(
        "webhook_accepted",
        ticket_id=payload.ticket_id,
        event_type=payload.event_type,
        task_id=task_id,
    )

    return JSONResponse(
        status_code=status.HTTP_202_ACCEPTED,
        content={"status": "accepted", "task_id": task_id},
    )
