from celery import Celery
from app.core.config import settings

celery_app = Celery(
    "options_intelligence",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.workers.tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        # Refresh snapshots for all watchlist symbols every 5 minutes during market hours
        "refresh-market-snapshots": {
            "task": "app.workers.tasks.refresh_all_watchlist_snapshots",
            "schedule": 300.0,  # every 5 min
        },
        # Expire stale recommendations every hour
        "expire-stale-recommendations": {
            "task": "app.workers.tasks.expire_stale_recommendations",
            "schedule": 3600.0,
        },
        # Refresh portfolio Greeks every 10 minutes
        "refresh-portfolio-greeks": {
            "task": "app.workers.tasks.refresh_all_portfolio_greeks",
            "schedule": 600.0,
        },
    },
)
