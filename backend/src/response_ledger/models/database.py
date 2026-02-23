"""SQLAlchemy ORM models for Response Ledger."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.ext.asyncio import AsyncAttrs, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(AsyncAttrs, DeclarativeBase):
    """Base class for all ORM models."""

    type_annotation_map = {
        dict[str, Any]: JSON,
    }


class Ticket(Base):
    """Represents a Zendesk ticket tracked by Response Ledger."""

    __tablename__ = "tickets"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    zendesk_ticket_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    subject: Mapped[str | None] = mapped_column(String(512), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    customer_id: Mapped[str | None] = mapped_column(String(64), index=True)
    requester_id: Mapped[str | None] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(20), default="open")
    current_priority: Mapped[str] = mapped_column(
        Enum("critical", "high", "medium", "low", name="priority_level"),
        default="medium",
    )
    current_score: Mapped[float] = mapped_column(Float, default=0.0)
    tags: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    first_response_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )
    last_scored_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    scoring_events: Mapped[list[ScoringEvent]] = relationship(
        back_populates="ticket", order_by="ScoringEvent.timestamp.desc()"
    )
    override_requests: Mapped[list[OverrideRequest]] = relationship(
        back_populates="ticket", order_by="OverrideRequest.created_at.desc()"
    )


class ScoringEvent(Base):
    """Immutable record of every scoring decision."""

    __tablename__ = "scoring_events"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    ticket_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tickets.id"), index=True
    )
    policy_version_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("policy_versions.id")
    )
    rule_breakdown: Mapped[dict[str, Any]] = mapped_column(JSON)
    ai_breakdown: Mapped[dict[str, Any]] = mapped_column(JSON)
    state_multipliers: Mapped[dict[str, Any]] = mapped_column(JSON)
    guardrail_applied: Mapped[bool] = mapped_column(Boolean, default=False)
    guardrail_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    final_score: Mapped[float] = mapped_column(Float)
    priority: Mapped[str] = mapped_column(
        Enum("critical", "high", "medium", "low", name="priority_level"),
    )
    timestamp: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    ticket: Mapped[Ticket] = relationship(back_populates="scoring_events")
    policy_version: Mapped[PolicyVersion] = relationship()


class OverrideRequest(Base):
    """Override request with governance workflow."""

    __tablename__ = "override_requests"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    ticket_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("tickets.id"), index=True
    )
    previous_priority: Mapped[str] = mapped_column(
        Enum("critical", "high", "medium", "low", name="priority_level"),
    )
    requested_priority: Mapped[str] = mapped_column(
        Enum("critical", "high", "medium", "low", name="priority_level"),
    )
    justification: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(
        Enum("pending", "approved", "rejected", "applied", name="override_status"),
        default="pending",
    )
    is_downgrade: Mapped[bool] = mapped_column(Boolean, default=False)
    requested_by: Mapped[str] = mapped_column(String(128))
    approved_by: Mapped[str | None] = mapped_column(String(128), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    ticket: Mapped[Ticket] = relationship(back_populates="override_requests")


class PolicyVersion(Base):
    """Versioned policy configuration with rule weights."""

    __tablename__ = "policy_versions"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    version: Mapped[str] = mapped_column(String(32), unique=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    rule_weights: Mapped[dict[str, Any]] = mapped_column(JSON)
    guardrail_config: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    activated_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class CustomerState(Base):
    """Rolling 30-day customer complaint state."""

    __tablename__ = "customer_states"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    complaint_count_30d: Mapped[int] = mapped_column(Integer, default=0)
    escalation_count_30d: Mapped[int] = mapped_column(Integer, default=0)
    last_complaint_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    computed_multiplier: Mapped[float] = mapped_column(Float, default=1.0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class SystemState(Base):
    """System-wide state metrics for scoring multipliers."""

    __tablename__ = "system_states"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    metric_name: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    metric_value: Mapped[float] = mapped_column(Float, default=0.0)
    computed_multiplier: Mapped[float] = mapped_column(Float, default=1.0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class AuditLog(Base):
    """Immutable audit log for all governance actions."""

    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    event_type: Mapped[str] = mapped_column(String(64), index=True)
    entity_type: Mapped[str] = mapped_column(String(32))
    entity_id: Mapped[str] = mapped_column(String(64), index=True)
    actor: Mapped[str | None] = mapped_column(String(128), nullable=True)
    metadata_json: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


async def init_db(database_url: str) -> async_sessionmaker:  # type: ignore[type-arg]
    """Initialize database engine and create tables."""
    engine = create_async_engine(database_url, echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    return async_sessionmaker(engine, expire_on_commit=False)
