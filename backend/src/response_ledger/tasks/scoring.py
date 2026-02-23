"""Celery tasks for async scoring and reconciliation.

Webhook handlers enqueue these tasks for background processing.
All tasks are idempotent and support retry with backoff.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Any

import structlog
from celery import shared_task
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.config.settings import get_settings
from response_ledger.models.database import Ticket, init_db
from response_ledger.scoring.engine import score_ticket

logger = structlog.get_logger()


def _run_async(coro: Any) -> Any:
    """Run an async coroutine from a sync Celery task."""
    loop = asyncio.new_event_loop()
    try:
        return loop.run_until_complete(coro)
    finally:
        loop.close()


@shared_task(
    bind=True,
    name="response_ledger.tasks.scoring.score_ticket_task",
    max_retries=3,
    default_retry_delay=30,
    acks_late=True,
)
def score_ticket_task(
    self: Any,
    ticket_id: str,
    subject: str,
    tags: list[str],
    customer_id: str | None = None,
    requester_id: str | None = None,
    description: str | None = None,
    event_type: str = "ticket.created",
) -> dict[str, Any]:
    """Score a ticket asynchronously.

    This is the primary entry point for scoring, enqueued by the webhook handler.
    Idempotent: re-scoring the same ticket produces a new scoring event.
    """
    try:
        return _run_async(
            _score_ticket_async(
                ticket_id, subject, tags, customer_id, requester_id, description, event_type
            )
        )
    except Exception as exc:
        logger.error(
            "score_ticket_task_failed",
            ticket_id=ticket_id,
            error=str(exc),
            retry=self.request.retries,
        )
        raise self.retry(exc=exc)


async def _score_ticket_async(
    ticket_id: str,
    subject: str,
    tags: list[str],
    customer_id: str | None,
    requester_id: str | None = None,
    description: str | None = None,
    event_type: str = "ticket.created",
) -> dict[str, Any]:
    """Async implementation of ticket scoring task."""
    settings = get_settings()
    session_factory = await init_db(settings.database_url)

    async with session_factory() as session:
        async with session.begin():
            # Get or create ticket
            result = await session.execute(
                select(Ticket).where(Ticket.id == ticket_id)
            )
            ticket = result.scalar_one_or_none()

            if ticket is None:
                ticket = Ticket(
                    id=ticket_id,
                    zendesk_ticket_id=ticket_id,
                    subject=subject or None,
                    description=description or None,
                    customer_id=customer_id,
                    requester_id=requester_id,
                    status="open",
                    created_at=datetime.now(timezone.utc),
                )
                session.add(ticket)
                await session.flush()
            else:
                if subject and not ticket.subject:
                    ticket.subject = subject
                if description and not ticket.description:
                    ticket.description = description

            scoring_event = await score_ticket(
                session=session,
                ticket=ticket,
                subject=subject,
                tags=tags,
                openai_api_key=settings.openai_api_key,
                openai_model=settings.openai_model,
                ai_adjustment_cap=settings.ai_adjustment_cap,
                state_multiplier_max=settings.state_multiplier_max,
            )

            logger.info(
                "scoring_task_complete",
                ticket_id=ticket_id,
                event_type=event_type,
                scoring_event_id=scoring_event.id,
                priority=scoring_event.priority,
            )

            return {
                "scoring_event_id": scoring_event.id,
                "ticket_id": ticket_id,
                "priority": scoring_event.priority,
                "score": scoring_event.final_score,
            }


@shared_task(
    name="response_ledger.tasks.scoring.reconcile_tickets",
    max_retries=1,
)
def reconcile_tickets() -> dict[str, Any]:
    """Scheduled reconciliation job.

    Runs periodically to ensure all open tickets have current scoring.
    """
    try:
        return _run_async(_reconcile_tickets_async())
    except Exception as exc:
        logger.error("reconciliation_failed", error=str(exc))
        return {"status": "failed", "error": str(exc)}


async def _reconcile_tickets_async() -> dict[str, Any]:
    """Async implementation of reconciliation."""
    settings = get_settings()
    session_factory = await init_db(settings.database_url)

    rescored = 0
    async with session_factory() as session:
        async with session.begin():
            result = await session.execute(
                select(Ticket).where(Ticket.status.in_(["open", "pending"]))
            )
            tickets = result.scalars().all()

            for ticket in tickets:
                try:
                    await score_ticket(
                        session=session,
                        ticket=ticket,
                        subject="",
                        tags=[],
                        openai_api_key=settings.openai_api_key,
                        openai_model=settings.openai_model,
                        ai_adjustment_cap=settings.ai_adjustment_cap,
                        state_multiplier_max=settings.state_multiplier_max,
                    )
                    rescored += 1
                except Exception as exc:
                    logger.error(
                        "reconciliation_ticket_failed",
                        ticket_id=ticket.id,
                        error=str(exc),
                    )

    logger.info("reconciliation_complete", rescored=rescored)
    return {"status": "complete", "rescored": rescored}


@shared_task(
    name="response_ledger.tasks.scoring.check_sla_breaches",
    max_retries=1,
)
def check_sla_breaches() -> dict[str, Any]:
    """Scheduled SLA breach check."""
    try:
        return _run_async(_check_sla_breaches_async())
    except Exception as exc:
        logger.error("sla_check_failed", error=str(exc))
        return {"status": "failed", "error": str(exc)}


async def _check_sla_breaches_async() -> dict[str, Any]:
    """Async implementation of SLA breach checking."""
    from response_ledger.sla.monitor import check_all_sla_status

    settings = get_settings()
    session_factory = await init_db(settings.database_url)

    async with session_factory() as session:
        summary = await check_all_sla_status(session, settings)
        logger.info(
            "sla_check_complete",
            total_open=summary.total_open,
            breached=summary.breached,
            warning=summary.warning,
        )
        return {
            "status": "complete",
            "total_open": summary.total_open,
            "breached": summary.breached,
            "warning": summary.warning,
        }
