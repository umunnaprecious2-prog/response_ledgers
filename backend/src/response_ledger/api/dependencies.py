"""FastAPI dependency injection."""

from __future__ import annotations

from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from response_ledger.config.settings import Settings, get_settings

# Module-level session factory, initialized at startup
_session_factory: async_sessionmaker | None = None  # type: ignore[type-arg]


def set_session_factory(factory: async_sessionmaker) -> None:  # type: ignore[type-arg]
    """Set the session factory (called at application startup)."""
    global _session_factory
    _session_factory = factory


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Yield an async database session with auto-commit on success."""
    if _session_factory is None:
        raise RuntimeError("Database session factory not initialized")
    async with _session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


def get_app_settings() -> Settings:
    """Return application settings dependency."""
    return get_settings()
