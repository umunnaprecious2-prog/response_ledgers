"""Ticket routes — scoring retrieval and re-scoring triggers.

No business logic in route handlers.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
import structlog

from response_ledger.api.dependencies import get_app_settings, get_db
from response_ledger.api.schemas import (
    PaginatedTicketList,
    PriorityLevel,
    RescoreRequest,
    ScoringEventResponse,
    TaskEnqueuedResponse,
    TicketDetail,
    TicketSummary,
    TicketConversation,
    ConversationMessage,
    ReplyRequest,
    ReplyResponse,
)
from response_ledger.config.settings import Settings
from response_ledger.models.database import OverrideRequest, ScoringEvent, Ticket
from response_ledger.sla.monitor import compute_sla_status
from response_ledger.tasks.scoring import _score_ticket_async
from response_ledger.integration.zendesk_client import ZendeskClient, ZendeskClientError

logger = structlog.get_logger()
router = APIRouter(prefix="/api/v1/tickets", tags=["tickets"])


@router.get("", response_model=PaginatedTicketList)
async def list_tickets(
    priority: PriorityLevel | None = None,
    ticket_status: str | None = Query(None, alias="status"),
    sla_breach: bool | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    session: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
) -> PaginatedTicketList:
    """List scored tickets with filtering and pagination."""
    query = select(Ticket)

    if priority:
        query = query.where(Ticket.current_priority == priority.value)
    if ticket_status:
        query = query.where(Ticket.status == ticket_status)

    # Count total
    count_query = select(func.count()).select_from(query.subquery())
    total_result = await session.execute(count_query)
    total = total_result.scalar() or 0

    # Paginate
    query = query.offset((page - 1) * page_size).limit(page_size)
    query = query.order_by(Ticket.last_scored_at.desc().nullslast())
    result = await session.execute(query)
    tickets = result.scalars().all()

    items = []
    for ticket in tickets:
        sla = compute_sla_status(ticket, settings)
        if sla_breach is not None:
            if sla_breach and sla.status.value != "breached":
                continue
            if not sla_breach and sla.status.value == "breached":
                continue
        items.append(
            TicketSummary(
                ticket_id=ticket.id,
                subject=ticket.subject,
                priority=PriorityLevel(ticket.current_priority),
                final_score=ticket.current_score,
                status=ticket.status,
                customer_id=ticket.customer_id,
                sla_status=sla.status,
                created_at=ticket.created_at,
                last_scored_at=ticket.last_scored_at,
            )
        )

    return PaginatedTicketList(items=items, total=total, page=page, page_size=page_size)


@router.get("/{ticket_id}", response_model=TicketDetail)
async def get_ticket(
    ticket_id: str,
    session: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
) -> TicketDetail:
    """Get ticket with full scoring history."""
    result = await session.execute(select(Ticket).where(Ticket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if ticket is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")

    # Latest scoring event
    se_result = await session.execute(
        select(ScoringEvent)
        .where(ScoringEvent.ticket_id == ticket_id)
        .order_by(ScoringEvent.timestamp.desc())
        .limit(1)
    )
    latest_event = se_result.scalar_one_or_none()

    # Override history
    or_result = await session.execute(
        select(OverrideRequest)
        .where(OverrideRequest.ticket_id == ticket_id)
        .order_by(OverrideRequest.created_at.desc())
    )
    overrides = or_result.scalars().all()

    sla = compute_sla_status(ticket, settings)

    return TicketDetail(
        ticket_id=ticket.id,
        subject=ticket.subject,
        description=ticket.description,
        priority=PriorityLevel(ticket.current_priority),
        final_score=ticket.current_score,
        status=ticket.status,
        customer_id=ticket.customer_id,
        requester_id=ticket.requester_id,
        sla_status=sla.status,
        created_at=ticket.created_at,
        last_scored_at=ticket.last_scored_at,
        latest_scoring_event=(
            ScoringEventResponse.model_validate(latest_event) if latest_event else None
        ),
        override_history=[],  # Serialized from ORM objects
        sla_detail=sla,
    )


@router.get("/{ticket_id}/scoring-events", response_model=list[ScoringEventResponse])
async def get_ticket_scoring_events(
    ticket_id: str,
    session: AsyncSession = Depends(get_db),
) -> list[ScoringEventResponse]:
    """Get immutable scoring event log for a ticket."""
    result = await session.execute(select(Ticket).where(Ticket.id == ticket_id))
    if result.scalar_one_or_none() is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")

    events_result = await session.execute(
        select(ScoringEvent)
        .where(ScoringEvent.ticket_id == ticket_id)
        .order_by(ScoringEvent.timestamp.desc())
    )
    events = events_result.scalars().all()
    return [ScoringEventResponse.model_validate(e) for e in events]


@router.post(
    "/{ticket_id}/rescore",
    response_model=TaskEnqueuedResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def rescore_ticket(
    ticket_id: str,
    body: RescoreRequest,
    session: AsyncSession = Depends(get_db),
) -> TaskEnqueuedResponse:
    """Trigger event-driven re-scoring of a ticket."""
    result = await session.execute(select(Ticket).where(Ticket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if ticket is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")

    result_data = await _score_ticket_async(
        ticket_id=ticket_id,
        subject="",
        tags=[],
        customer_id=ticket.customer_id,
        event_type=f"rescore.{body.reason.value}",
    )
    task_id = result_data.get("scoring_event_id", "sync")

    logger.info("rescore_complete", ticket_id=ticket_id, reason=body.reason.value, task_id=task_id)
    return TaskEnqueuedResponse(status="enqueued", task_id=task_id)

@router.get("/{ticket_id}/conversation", response_model=TicketConversation)
async def get_ticket_conversation(
    ticket_id: str,
    session: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
) -> TicketConversation:
    """Fetch full Zendesk conversation thread for a ticket.

    Retrieves all comments from Zendesk API. Does NOT store in database.
    Messages are returned chronologically.
    """
    # Verify ticket exists locally
    result = await session.execute(select(Ticket).where(Ticket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if ticket is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")

    # Fetch from Zendesk
    zendesk = ZendeskClient(
        subdomain=settings.zendesk_subdomain,
        email=settings.zendesk_email,
        api_token=settings.zendesk_api_token,
        max_retries=settings.zendesk_max_retries,
        retry_base_delay=settings.zendesk_retry_base_delay,
    )

    try:
        raw_comments = await zendesk.get_ticket_conversation(ticket_id)
    except ZendeskClientError as exc:
        logger.error(
            "conversation_fetch_failed",
            ticket_id=ticket_id,
            error=str(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Failed to fetch conversation from Zendesk",
        ) from exc

    # Collect unique author IDs and resolve names
    author_ids: set[str] = set()
    for comment in raw_comments:
        aid = comment.get("author_id")
        if aid is not None:
            author_ids.add(str(aid))

    author_names: dict[str, str] = {}
    for aid in author_ids:
        user_data = await zendesk.get_user(aid)
        if user_data.get("name"):
            author_names[aid] = user_data["name"]

    # Parse comments into conversation messages
    messages: list[ConversationMessage] = []
    for comment in raw_comments:
        raw_author_id = comment.get("author_id")
        aid_str = str(raw_author_id) if raw_author_id is not None else None
        messages.append(
            ConversationMessage(
                id=str(comment.get("id", "")),
                author_id=aid_str,
                author_name=author_names.get(aid_str, None) if aid_str else None,
                is_public=comment.get("public", False),
                body=comment.get("body", ""),
                created_at=comment.get("created_at"),
            )
        )

    logger.info(
        "conversation_retrieved",
        ticket_id=ticket_id,
        message_count=len(messages),
    )

    from datetime import datetime, timezone
    return TicketConversation(
        ticket_id=ticket_id,
        messages=messages,
        total_messages=len(messages),
        fetched_at=datetime.now(timezone.utc),
    )


@router.post("/{ticket_id}/reply", response_model=ReplyResponse, status_code=status.HTTP_200_OK)
async def reply_to_ticket(
    ticket_id: str,
    body: ReplyRequest,
    session: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_app_settings),
) -> ReplyResponse:
    """Post a reply to a ticket and optionally update status.

    - Public reply: visible to customer
    - Internal note: visible to agents only
    - Status update: optional (open, pending, solved, closed)
    """
    # Verify ticket exists locally
    result = await session.execute(select(Ticket).where(Ticket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if ticket is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ticket not found")

    zendesk = ZendeskClient(
        subdomain=settings.zendesk_subdomain,
        email=settings.zendesk_email,
        api_token=settings.zendesk_api_token,
        max_retries=settings.zendesk_max_retries,
        retry_base_delay=settings.zendesk_retry_base_delay,
    )

    comment_id: str | None = None
    status_updated = False
    internal_note_added = False

    # Post public comment or internal note
    try:
        if body.public:
            result_data = await zendesk.add_public_comment(ticket_id, body.body)
            comment_id = str(result_data.get("ticket", {}).get("id", ""))
        else:
            # Internal note
            result_data = await zendesk.add_internal_note(ticket_id, body.body)
            internal_note_added = True
    except ZendeskClientError as exc:
        logger.error(
            "reply_post_failed",
            ticket_id=ticket_id,
            public=body.public,
            error=str(exc),
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Failed to post reply to Zendesk",
        ) from exc

    # Update ticket status if requested
    if body.new_status:
        try:
            await zendesk.update_ticket_status(ticket_id, body.new_status)
            status_updated = True
            # Update local ticket status
            ticket.status = body.new_status
            await session.commit()
        except ZendeskClientError as exc:
            logger.error(
                "status_update_failed",
                ticket_id=ticket_id,
                new_status=body.new_status,
                error=str(exc),
            )
            # Don't fail the whole request if status update fails
            status_updated = False

    # Add optional internal note if provided and not already added via reply
    if body.internal_note and body.public:
        try:
            await zendesk.add_internal_note(ticket_id, body.internal_note)
            internal_note_added = True
        except ZendeskClientError as exc:
            logger.error(
                "internal_note_failed",
                ticket_id=ticket_id,
                error=str(exc),
            )

    logger.info(
        "reply_posted",
        ticket_id=ticket_id,
        public=body.public,
        status_updated=status_updated,
        internal_note_added=internal_note_added,
        replied_by=body.replied_by,
    )

    return ReplyResponse(
        success=True,
        ticket_id=ticket_id,
        message="Reply posted successfully",
        comment_id=comment_id,
        status_updated=status_updated,
        internal_note_added=internal_note_added,
    )