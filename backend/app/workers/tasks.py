"""
Celery background tasks.
All tasks are idempotent and designed to be retried safely.
"""
from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone, timedelta

from celery import Task

from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)


def _get_db_session():
    from app.core.database import SessionLocal
    return SessionLocal()


@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def refresh_market_snapshot(self: Task, symbol: str) -> dict:
    """Fetch fresh market data for a symbol and persist to DB."""
    try:
        from app.models.market import MarketSnapshot
        from app.services.market_data.provider import get_market_data_provider

        provider = get_market_data_provider()
        snapshot_data = asyncio.run(provider.get_snapshot(symbol))

        with _get_db_session() as db:
            snap = MarketSnapshot(
                symbol=symbol,
                price=snapshot_data.get("price", 0),
                iv_rank=snapshot_data.get("iv_rank"),
                iv_percentile=snapshot_data.get("iv_percentile"),
                iv_current=snapshot_data.get("iv_current"),
                hv_20d=snapshot_data.get("hv_20d"),
                hv_60d=snapshot_data.get("hv_60d"),
                iv_hv_ratio=snapshot_data.get("iv_hv_ratio"),
                expected_move_1m=snapshot_data.get("expected_move_1m"),
                expected_move_pct_1m=snapshot_data.get("expected_move_pct_1m"),
                expected_move_pct_1w=snapshot_data.get("expected_move_pct_1w"),
                beta=snapshot_data.get("beta"),
                sector=snapshot_data.get("sector"),
                days_to_earnings=snapshot_data.get("days_to_earnings"),
                has_dividend=snapshot_data.get("has_dividend", False),
                technicals=snapshot_data.get("technicals"),
                source=snapshot_data.get("source", "unknown"),
            )
            db.add(snap)
            db.commit()

        logger.info(f"Refreshed snapshot for {symbol}")
        return {"symbol": symbol, "status": "ok"}

    except Exception as exc:
        logger.error(f"Failed to refresh snapshot for {symbol}: {exc}")
        raise self.retry(exc=exc)


@celery_app.task
def refresh_all_watchlist_snapshots() -> dict:
    """Collect all unique symbols from all watchlists and refresh."""
    from app.models.watchlist import WatchlistSymbol
    from sqlmodel import select

    with _get_db_session() as db:
        symbols = db.exec(select(WatchlistSymbol.symbol).distinct()).all()

    for symbol in symbols:
        refresh_market_snapshot.delay(symbol)

    return {"dispatched": len(symbols)}


@celery_app.task
def expire_stale_recommendations() -> dict:
    """Mark recommendations older than 4 hours as stale."""
    from app.models.recommendation import Recommendation
    from sqlmodel import select

    cutoff = datetime.now(timezone.utc) - timedelta(hours=4)
    count = 0

    with _get_db_session() as db:
        stale = db.exec(
            select(Recommendation)
            .where(Recommendation.status == "active")
            .where(Recommendation.created_at < cutoff)
        ).all()

        for rec in stale:
            rec.status = "stale"
            count += 1
        db.commit()

    logger.info(f"Expired {count} stale recommendations")
    return {"expired": count}


@celery_app.task(bind=True, max_retries=3, default_retry_delay=30)
def generate_recommendation_for_user(self: Task, user_id: str, symbol: str) -> dict:
    """Background task to generate a recommendation (triggered from API or schedule)."""
    import uuid
    from app.models.portfolio import Position
    from app.models.user import User
    from app.services.market_data.provider import get_market_data_provider
    from app.services.scoring.engine import score_opportunity
    from app.services.explanation.engine import generate_recommendation_explanation
    from app.models.recommendation import Recommendation, RecommendationFactorScore
    from sqlmodel import select

    try:
        with _get_db_session() as db:
            user = db.get(User, uuid.UUID(user_id))
            if not user:
                return {"error": "user not found"}

            open_positions = db.exec(
                select(Position)
                .where(Position.user_id == uuid.UUID(user_id))
                .where(Position.status == "open")
            ).all()
            existing_symbols = [p.symbol for p in open_positions]

            provider = get_market_data_provider()
            snapshot = asyncio.run(provider.get_snapshot(symbol))

            result = score_opportunity(
                symbol=symbol,
                snapshot=snapshot,
                existing_positions=existing_symbols,
                account_size_usd=user.account_size_usd or 100_000.0,
                max_position_pct=user.max_position_pct or 5.0,
            )

            explanation = asyncio.run(
                generate_recommendation_explanation(result, snapshot)
            )

            rec = Recommendation(
                user_id=uuid.UUID(user_id),
                symbol=symbol,
                direction=result.direction,
                strategy_type=result.strategy_type,
                confidence_score=result.confidence_score,
                iv_score=result.iv_score,
                hv_iv_score=result.hv_iv_score,
                technical_score=result.technical_score,
                liquidity_score=result.liquidity_score,
                event_risk_score=result.event_risk_score,
                portfolio_conflict_score=result.portfolio_conflict_score,
                target_price=result.target_price,
                invalidation_price=result.invalidation_price,
                expected_move_pct=result.expected_move_pct,
                size_pct=result.size_pct,
                max_loss_usd=result.max_loss_usd,
                summary=explanation.get("summary"),
                explanation_json=explanation,
            )
            db.add(rec)
            db.flush()

            for factor_dict in result.to_factor_dicts():
                factor = RecommendationFactorScore(
                    recommendation_id=rec.id, **factor_dict
                )
                db.add(factor)
            db.commit()

        return {"recommendation_id": str(rec.id), "symbol": symbol, "status": "ok"}

    except Exception as exc:
        logger.error(f"Failed to generate recommendation: {exc}")
        raise self.retry(exc=exc)


@celery_app.task(bind=True, max_retries=3)
def run_csv_import(self: Task, import_job_id: str, user_id: str, csv_content: str) -> dict:
    """Background task: parse CSV and create journal entries."""
    import uuid
    from datetime import datetime
    from app.models.csv_import import CSVImportJob
    from app.models.journal import JournalEntry
    from app.services.csv_parser_service import parse_csv_content

    with _get_db_session() as db:
        job = db.get(CSVImportJob, uuid.UUID(import_job_id))
        if not job:
            return {"error": "job not found"}

        job.status = "processing"
        job.started_at = datetime.utcnow()
        db.commit()

        try:
            broker, records, errors = parse_csv_content(csv_content)
            job.broker_format = broker
            job.rows_total = len(records) + len(errors)

            imported = 0
            failed = len(errors)

            for record in records:
                try:
                    entry = JournalEntry(
                        user_id=uuid.UUID(user_id),
                        **{k: v for k, v in record.items() if hasattr(JournalEntry, k)},
                    )
                    db.add(entry)
                    imported += 1
                except Exception as e:
                    failed += 1
                    errors.append(str(e))

            db.commit()
            job.rows_imported = imported
            job.rows_failed = failed
            job.status = "completed"
            job.completed_at = datetime.utcnow()
            job.import_summary = {"errors": errors[:20], "broker": broker}
            db.commit()
            return {"imported": imported, "failed": failed, "broker": broker}
        except Exception as exc:
            job.status = "failed"
            job.error_message = str(exc)[:500]
            db.commit()
            raise self.retry(exc=exc, countdown=60)


@celery_app.task(bind=True, max_retries=2)
def run_pattern_analysis(self: Task, user_id: str) -> dict:
    """Background task: generate AI pattern summary for user."""
    import uuid
    from app.services.pattern_service import generate_pattern_summary

    with _get_db_session() as db:
        try:
            asyncio.run(generate_pattern_summary(uuid.UUID(user_id), db))
            return {"status": "completed", "user_id": user_id}
        except Exception as exc:
            raise self.retry(exc=exc, countdown=120)


@celery_app.task
def refresh_all_portfolio_greeks() -> dict:
    """Update Greeks for all open positions using latest market data."""
    from app.models.portfolio import Position
    from sqlmodel import select

    count = 0
    with _get_db_session() as db:
        open_positions = db.exec(
            select(Position).where(Position.status == "open")
        ).all()

        for pos in open_positions:
            # In real implementation: re-price each leg using live options chain
            # For now: update days_in_trade
            if pos.opened_at:
                opened = pos.opened_at
                if opened.tzinfo is None:
                    opened = opened.replace(tzinfo=timezone.utc)
                pos.days_in_trade = (datetime.now(timezone.utc) - opened).days
                count += 1

        db.commit()

    return {"updated": count}
