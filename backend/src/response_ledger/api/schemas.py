"""Pydantic v2 schemas for API request/response validation."""

from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class PriorityLevel(str, Enum):
    """Ticket priority levels."""

    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


PRIORITY_RANK: dict[PriorityLevel, int] = {
    PriorityLevel.CRITICAL: 4,
    PriorityLevel.HIGH: 3,
    PriorityLevel.MEDIUM: 2,
    PriorityLevel.LOW: 1,
}


class OverrideStatus(str, Enum):
    """Override request status."""

    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    APPLIED = "applied"


class SlaStatus(str, Enum):
    """SLA compliance status."""

    WITHIN = "within"
    WARNING = "warning"
    BREACHED = "breached"


class RescoreReason(str, Enum):
    """Reason for re-scoring a ticket."""

    MANUAL = "manual"
    POLICY_CHANGE = "policy_change"
    STATE_UPDATE = "state_update"
    ESCALATION = "escalation"


# --- Health ---


class HealthResponse(BaseModel):
    """Health check response."""

    status: str = "healthy"
    version: str
    database: str = "connected"
    redis: str = "connected"


# --- Webhook ---


class ZendeskWebhookPayload(BaseModel):
    """Inbound Zendesk webhook event."""

    model_config = ConfigDict(extra="ignore")

    ticket_id: str
    event_type: str
    ticket_subject: str | None = None
    ticket_description: str | None = None
    ticket_status: str | None = None
    ticket_tags: list[str] = Field(default_factory=list)
    requester_id: str | None = None
    customer_id: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class WebhookAcceptedResponse(BaseModel):
    """Response after accepting a webhook."""

    status: str = "accepted"
    task_id: str


class TaskEnqueuedResponse(BaseModel):
    """Response after enqueuing an async task."""

    status: str = "enqueued"
    task_id: str


# --- Scoring ---


class AIBreakdown(BaseModel):
    """AI contribution details in scoring."""

    raw_adjustment: float = 0.0
    capped_adjustment: float = 0.0
    confidence: float = 0.0
    model: str = ""
    fallback_used: bool = False


class StateMultipliers(BaseModel):
    """State multiplier details."""

    customer_multiplier: float = 1.0
    system_multiplier: float = 1.0
    combined: float = 1.0


class ScoringEventResponse(BaseModel):
    """Immutable scoring event record."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    ticket_id: str
    policy_version_id: str
    rule_breakdown: dict[str, float]
    ai_breakdown: dict[str, Any]
    state_multipliers: dict[str, Any]
    guardrail_applied: bool = False
    guardrail_reason: str | None = None
    final_score: float
    priority: PriorityLevel
    timestamp: datetime


class RescoreRequest(BaseModel):
    """Request to re-score a ticket."""

    reason: RescoreReason


# --- Ticket ---


class TicketSummary(BaseModel):
    """Ticket summary for list view."""

    model_config = ConfigDict(from_attributes=True)

    ticket_id: str
    subject: str | None = None
    priority: PriorityLevel
    final_score: float
    status: str
    customer_id: str | None = None
    sla_status: SlaStatus | None = None
    created_at: datetime
    last_scored_at: datetime | None = None


class TicketDetail(BaseModel):
    """Full ticket detail with scoring history."""

    model_config = ConfigDict(from_attributes=True)

    ticket_id: str
    subject: str | None = None
    description: str | None = None
    priority: PriorityLevel
    final_score: float
    status: str
    customer_id: str | None = None
    requester_id: str | None = None
    sla_status: SlaStatus | None = None
    created_at: datetime
    last_scored_at: datetime | None = None
    latest_scoring_event: ScoringEventResponse | None = None
    override_history: list[OverrideResponse] = Field(default_factory=list)
    sla_detail: SlaBreachEntry | None = None


class PaginatedTicketList(BaseModel):
    """Paginated ticket list."""

    items: list[TicketSummary]
    total: int
    page: int
    page_size: int


# --- Override ---


class OverrideRequestCreate(BaseModel):
    """Create an override request."""

    ticket_id: str
    requested_priority: PriorityLevel
    justification: str = Field(min_length=10)
    requested_by: str


class OverrideResponse(BaseModel):
    """Override request response."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    ticket_id: str
    previous_priority: PriorityLevel
    requested_priority: PriorityLevel
    justification: str
    status: OverrideStatus
    is_downgrade: bool
    requested_by: str
    approved_by: str | None = None
    rejection_reason: str | None = None
    created_at: datetime
    resolved_at: datetime | None = None


class OverrideApproval(BaseModel):
    """Approve an override."""

    approved_by: str


class OverrideRejection(BaseModel):
    """Reject an override."""

    rejected_by: str
    reason: str = Field(min_length=5)


class PaginatedOverrideList(BaseModel):
    """Paginated override list."""

    items: list[OverrideResponse]
    total: int
    page: int
    page_size: int


# --- Policy ---


class GuardrailConfig(BaseModel):
    """Guardrail configuration within a policy."""

    prevent_critical_downgrade: bool = True
    financial_threshold: float = 0.8
    regulatory_keywords: list[str] = Field(default_factory=list)


class PolicyCreateRequest(BaseModel):
    """Create a new policy version."""

    version: str
    description: str | None = None
    rule_weights: dict[str, float]
    guardrail_config: GuardrailConfig | None = None


class PolicyVersionResponse(BaseModel):
    """Policy version response."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    version: str
    description: str | None = None
    rule_weights: dict[str, float]
    guardrail_config: dict[str, Any] | None = None
    is_active: bool
    created_at: datetime
    activated_at: datetime | None = None


# --- SLA ---


class SlaStatusSummary(BaseModel):
    """SLA status summary."""

    total_open: int
    within_sla: int
    warning: int
    breached: int
    breach_rate: float


class SlaBreachEntry(BaseModel):
    """Individual SLA breach/warning entry."""

    ticket_id: str
    priority: PriorityLevel
    sla_target_minutes: int
    elapsed_minutes: float
    remaining_minutes: float
    status: SlaStatus
    first_response_at: datetime | None = None


# --- Dashboard ---


class PriorityHeatmap(BaseModel):
    """Priority distribution heatmap."""

    distribution: dict[str, int]
    total: int
    timestamp: datetime


class OverrideFeedEntry(BaseModel):
    """Override activity feed entry."""

    override_id: str
    ticket_id: str
    action: str
    previous_priority: PriorityLevel | None = None
    new_priority: PriorityLevel | None = None
    actor: str
    timestamp: datetime


class PaginatedDecisionLog(BaseModel):
    """Paginated decision log."""

    items: list[ScoringEventResponse]
    total: int
    page: int
    page_size: int


class DashboardMetrics(BaseModel):
    """Aggregate operational metrics."""

    avg_first_response_minutes: float = 0.0
    total_tickets_scored: int = 0
    total_overrides: int = 0
    override_approval_rate: float = 0.0
    ai_fallback_rate: float = 0.0
    sla_compliance_rate: float = 0.0
    tickets_by_priority: dict[str, int] = Field(default_factory=dict)


# --- Error ---


class ErrorResponse(BaseModel):
    """Standard error response."""

    detail: str

# --- Conversation & Replies ---


class ConversationMessage(BaseModel):
    """Single message in ticket conversation."""

    id: str
    author_id: str | None = None
    author_name: str | None = None
    is_public: bool
    body: str
    created_at: datetime


class TicketConversation(BaseModel):
    """Full ticket conversation thread."""

    ticket_id: str
    messages: list[ConversationMessage]
    total_messages: int
    fetched_at: datetime


class ReplyRequest(BaseModel):
    """Request to reply to a ticket."""

    body: str = Field(min_length=5, max_length=5000)
    public: bool = True  # True = customer visible, False = internal note
    new_status: str | None = Field(
        default=None,
        description="Optional new status: open, pending, solved, closed"
    )
    internal_note: str | None = Field(
        default=None,
        description="Optional internal note visible only to agents",
        max_length=1000
    )
    replied_by: str = Field(description="Agent email or user ID posting reply")


class ReplyResponse(BaseModel):
    """Response after posting a reply."""

    success: bool
    ticket_id: str
    message: str
    comment_id: str | None = None
    status_updated: bool = False
    internal_note_added: bool = False