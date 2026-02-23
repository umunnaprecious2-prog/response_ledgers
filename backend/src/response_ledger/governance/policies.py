"""Policy versioning and configuration management.

All policy changes are versioned. Only one policy can be active at a time.
Policy version ID is recorded with every scoring event for auditability.
"""

from __future__ import annotations

from datetime import datetime, timezone

import structlog
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from response_ledger.models.database import AuditLog, PolicyVersion

logger = structlog.get_logger()


class PolicyError(Exception):
    """Error in policy management."""


async def create_policy(
    session: AsyncSession,
    version: str,
    rule_weights: dict[str, float],
    description: str | None = None,
    guardrail_config: dict | None = None,
) -> PolicyVersion:
    """Create a new policy version."""
    # Check for duplicate version
    result = await session.execute(
        select(PolicyVersion).where(PolicyVersion.version == version)
    )
    if result.scalar_one_or_none() is not None:
        raise PolicyError(f"Policy version '{version}' already exists")

    policy = PolicyVersion(
        version=version,
        description=description,
        rule_weights=rule_weights,
        guardrail_config=guardrail_config,
        is_active=False,
    )
    session.add(policy)
    await session.flush()

    audit = AuditLog(
        event_type="policy_created",
        entity_type="policy",
        entity_id=policy.id,
        metadata_json={"version": version},
    )
    session.add(audit)
    await session.flush()

    logger.info("policy_created", policy_id=policy.id, version=version)
    return policy


async def activate_policy(
    session: AsyncSession,
    policy_id: str,
) -> PolicyVersion:
    """Activate a policy version, deactivating all others."""
    result = await session.execute(
        select(PolicyVersion).where(PolicyVersion.id == policy_id)
    )
    policy = result.scalar_one_or_none()
    if policy is None:
        raise PolicyError(f"Policy {policy_id} not found")

    # Deactivate all policies
    await session.execute(
        update(PolicyVersion).values(is_active=False)
    )

    # Activate the selected policy
    policy.is_active = True
    policy.activated_at = datetime.now(timezone.utc)

    audit = AuditLog(
        event_type="policy_activated",
        entity_type="policy",
        entity_id=policy.id,
        metadata_json={"version": policy.version},
    )
    session.add(audit)
    await session.flush()

    logger.info("policy_activated", policy_id=policy.id, version=policy.version)
    return policy


async def list_policies(session: AsyncSession) -> list[PolicyVersion]:
    """List all policy versions."""
    result = await session.execute(
        select(PolicyVersion).order_by(PolicyVersion.created_at.desc())
    )
    return list(result.scalars().all())


async def get_active_policy(session: AsyncSession) -> PolicyVersion | None:
    """Get the currently active policy."""
    result = await session.execute(
        select(PolicyVersion).where(PolicyVersion.is_active.is_(True)).limit(1)
    )
    return result.scalar_one_or_none()
