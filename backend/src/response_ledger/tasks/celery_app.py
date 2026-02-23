"""Celery application configuration."""

from __future__ import annotations

from celery import Celery

from response_ledger.config.settings import get_settings


def create_celery_app() -> Celery:
    """Create and configure the Celery application."""
    settings = get_settings()
    app = Celery(
        "response_ledger",
        broker=settings.celery_broker_url,
        backend=settings.celery_result_backend,
    )

    app.conf.update(
        task_serializer="json",
        accept_content=["json"],
        result_serializer="json",
        timezone="UTC",
        enable_utc=True,
        task_acks_late=True,
        task_reject_on_worker_lost=True,
        worker_prefetch_multiplier=1,
        beat_schedule={
            "reconciliation-every-5-minutes": {
                "task": "response_ledger.tasks.scoring.reconcile_tickets",
                "schedule": 300.0,
            },
            "sla-check-every-minute": {
                "task": "response_ledger.tasks.scoring.check_sla_breaches",
                "schedule": 60.0,
            },
        },
    )

    app.autodiscover_tasks(["response_ledger.tasks"])
    return app


celery_app = create_celery_app()
