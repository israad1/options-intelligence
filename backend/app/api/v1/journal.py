from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel
from sqlmodel import func, select

from app.core.deps import CurrentUser, DBSession
from app.models.journal import JournalEntry
from app.models.ai_pattern import AIPatternSummary
from app.schemas.journal import (
    JournalEntryIn,
    JournalEntryOut,
    JournalEntryUpdate,
    JournalListOut,
    JournalStatsOut,
)
from app.services.explanation.engine import generate_journal_review

# NOTE: app.services.pattern_service must be created by the services agent.
# Expected interface:
#   needs_refresh(summary: AIPatternSummary | None) -> bool
#   generate_pattern_summary(user_id: uuid.UUID, db: Session) -> None  (async, writes to DB)
from app.services.pattern_service import needs_refresh, generate_pattern_summary

router = APIRouter(prefix="/journal", tags=["journal"])


@router.get("/entries", response_model=JournalListOut)
def list_entries(
    current_user: CurrentUser,
    db: DBSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    outcome: str | None = None,
    symbol: str | None = None,
    setup_family: str | None = None,
    tag: str | None = None,
) -> JournalListOut:
    query = select(JournalEntry).where(JournalEntry.user_id == current_user.id)

    if outcome:
        query = query.where(JournalEntry.outcome == outcome)
    if symbol:
        query = query.where(JournalEntry.symbol == symbol.upper())
    if setup_family:
        query = query.where(JournalEntry.setup_family == setup_family)
    # Tag filter — JSON array contains
    if tag:
        query = query.where(JournalEntry.tags.contains([tag]))  # type: ignore[union-attr]

    query = query.order_by(JournalEntry.entry_date.desc())  # type: ignore[arg-type]

    all_items = db.exec(query).all()
    total = len(all_items)
    items = db.exec(query.offset((page - 1) * page_size).limit(page_size)).all()

    return JournalListOut(
        items=[JournalEntryOut.model_validate(e) for e in items],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.post("/entries", response_model=JournalEntryOut, status_code=status.HTTP_201_CREATED)
def create_entry(
    payload: JournalEntryIn,
    current_user: CurrentUser,
    db: DBSession,
) -> JournalEntryOut:
    entry_data = payload.model_dump(exclude_none=True)
    entry_data["user_id"] = current_user.id
    if "symbol" in entry_data:
        entry_data["symbol"] = entry_data["symbol"].upper()

    entry = JournalEntry(**entry_data)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return JournalEntryOut.model_validate(entry)


@router.get("/entries/{entry_id}", response_model=JournalEntryOut)
def get_entry(
    entry_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
) -> JournalEntryOut:
    entry = db.get(JournalEntry, entry_id)
    if entry is None or entry.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Journal entry not found")
    return JournalEntryOut.model_validate(entry)


@router.patch("/entries/{entry_id}", response_model=JournalEntryOut)
def update_entry(
    entry_id: uuid.UUID,
    payload: JournalEntryUpdate,
    current_user: CurrentUser,
    db: DBSession,
) -> JournalEntryOut:
    entry = db.get(JournalEntry, entry_id)
    if entry is None or entry.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Journal entry not found")

    for field, value in payload.model_dump(exclude_none=True).items():
        setattr(entry, field, value)
    entry.updated_at = datetime.now(timezone.utc)

    db.add(entry)
    db.commit()
    db.refresh(entry)
    return JournalEntryOut.model_validate(entry)


@router.delete("/entries/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_entry(
    entry_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
) -> None:
    entry = db.get(JournalEntry, entry_id)
    if entry is None or entry.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Journal entry not found")
    db.delete(entry)
    db.commit()


@router.post("/entries/{entry_id}/ai-review", response_model=JournalEntryOut)
async def ai_review_entry(
    entry_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
) -> JournalEntryOut:
    entry = db.get(JournalEntry, entry_id)
    if entry is None or entry.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Journal entry not found")

    entry_dict = {
        "symbol": entry.symbol,
        "strategy_type": entry.strategy_type,
        "setup_family": entry.setup_family,
        "thesis": entry.thesis,
        "planned_structure": entry.planned_structure,
        "planned_entry_price": entry.planned_entry_price,
        "planned_max_loss": entry.planned_max_loss,
        "actual_entry_price": entry.actual_entry_price,
        "slippage": entry.slippage,
        "outcome": entry.outcome,
        "pnl_usd": entry.pnl_usd,
        "pnl_pct": entry.pnl_pct,
        "hold_duration_days": entry.hold_duration_days,
        "user_notes": entry.user_notes,
        "what_went_right": entry.what_went_right,
        "what_went_wrong": entry.what_went_wrong,
    }

    review = await generate_journal_review(entry_dict)

    entry.ai_review = review.get("review_text")
    entry.ai_review_json = review
    entry.ai_reviewed_at = datetime.now(timezone.utc)
    entry.updated_at = datetime.now(timezone.utc)

    db.add(entry)
    db.commit()
    db.refresh(entry)
    return JournalEntryOut.model_validate(entry)


@router.get("/stats", response_model=JournalStatsOut)
def get_journal_stats(current_user: CurrentUser, db: DBSession) -> JournalStatsOut:
    entries = db.exec(
        select(JournalEntry).where(JournalEntry.user_id == current_user.id)
    ).all()

    if not entries:
        return JournalStatsOut(
            total_trades=0, win_rate=0.0, avg_pnl_usd=0.0, avg_pnl_pct=0.0,
            total_pnl_usd=0.0, best_trade_pnl=None, worst_trade_pnl=None,
            avg_hold_days=None, most_common_setup=None, win_rate_by_strategy={},
            pnl_by_month=[],
        )

    closed = [e for e in entries if e.outcome in ("win", "loss", "scratch")]
    wins = [e for e in closed if e.outcome == "win"]
    win_rate = len(wins) / len(closed) * 100 if closed else 0.0

    pnls = [e.pnl_usd for e in closed if e.pnl_usd is not None]
    total_pnl = sum(pnls) if pnls else 0.0
    avg_pnl = sum(pnls) / len(pnls) if pnls else 0.0

    pnl_pcts = [e.pnl_pct for e in closed if e.pnl_pct is not None]
    avg_pnl_pct = sum(pnl_pcts) / len(pnl_pcts) if pnl_pcts else 0.0

    hold_days = [e.hold_duration_days for e in closed if e.hold_duration_days is not None]
    avg_hold = sum(hold_days) / len(hold_days) if hold_days else None

    # Win rate by strategy
    from collections import defaultdict, Counter
    strategy_wins: dict[str, int] = defaultdict(int)
    strategy_totals: dict[str, int] = defaultdict(int)
    for e in closed:
        if e.strategy_type:
            strategy_totals[e.strategy_type] += 1
            if e.outcome == "win":
                strategy_wins[e.strategy_type] += 1

    win_rate_by_strategy = {
        k: round(strategy_wins[k] / strategy_totals[k] * 100, 1)
        for k in strategy_totals
    }

    # Most common setup
    setups = [e.setup_family for e in entries if e.setup_family]
    most_common = Counter(setups).most_common(1)[0][0] if setups else None

    # P&L by month
    pnl_by_month: dict[str, float] = defaultdict(float)
    for e in closed:
        if e.pnl_usd is not None and e.entry_date:
            month_key = e.entry_date.strftime("%Y-%m")
            pnl_by_month[month_key] += e.pnl_usd

    return JournalStatsOut(
        total_trades=len(entries),
        win_rate=round(win_rate, 1),
        avg_pnl_usd=round(avg_pnl, 2),
        avg_pnl_pct=round(avg_pnl_pct, 2),
        total_pnl_usd=round(total_pnl, 2),
        best_trade_pnl=max(pnls) if pnls else None,
        worst_trade_pnl=min(pnls) if pnls else None,
        avg_hold_days=round(avg_hold, 1) if avg_hold else None,
        most_common_setup=most_common,
        win_rate_by_strategy=win_rate_by_strategy,
        pnl_by_month=[{"month": k, "pnl": round(v, 2)} for k, v in sorted(pnl_by_month.items())],
    )


# ── Phase 2: P&L Calendar & AI Pattern Summary ──────────────────────────────


class PnLCalendarDay(BaseModel):
    date: str           # "YYYY-MM-DD"
    pnl: float
    trade_count: int
    outcome_summary: str | None  # e.g. "2W 1L"


class AIPatternSummaryResponse(BaseModel):
    entries_analyzed: int
    pattern_text: str | None
    patterns_json: dict
    generated_at: str
    status: str


@router.get("/pnl-calendar", response_model=list[PnLCalendarDay])
def get_pnl_calendar(
    current_user: CurrentUser,
    db: DBSession,
    days: int = Query(365, ge=30, le=730),
) -> list[PnLCalendarDay]:
    """
    Aggregate journal P&L by date for calendar heatmap.
    Returns one row per day with trades.
    """
    from datetime import date, timedelta

    since = date.today() - timedelta(days=days)

    entries = db.exec(
        select(JournalEntry)
        .where(JournalEntry.user_id == current_user.id)
        .where(JournalEntry.entry_date >= since)
        .where(JournalEntry.pnl_usd.isnot(None))  # type: ignore[union-attr]
        .order_by(JournalEntry.entry_date)  # type: ignore[arg-type]
    ).all()

    # Group by date
    day_map: dict[str, dict] = {}
    for entry in entries:
        d = str(entry.entry_date)
        if d not in day_map:
            day_map[d] = {"pnl": 0.0, "wins": 0, "losses": 0, "count": 0}
        day_map[d]["pnl"] += entry.pnl_usd or 0
        day_map[d]["count"] += 1
        if entry.outcome == "win":
            day_map[d]["wins"] += 1
        elif entry.outcome == "loss":
            day_map[d]["losses"] += 1

    result: list[PnLCalendarDay] = []
    for d, agg in sorted(day_map.items()):
        w, l = agg["wins"], agg["losses"]
        outcome_summary = None
        if w or l:
            parts = []
            if w:
                parts.append(f"{w}W")
            if l:
                parts.append(f"{l}L")
            outcome_summary = " ".join(parts)
        result.append(
            PnLCalendarDay(
                date=d,
                pnl=round(agg["pnl"], 2),
                trade_count=agg["count"],
                outcome_summary=outcome_summary,
            )
        )
    return result


@router.get("/ai-pattern-summary", response_model=AIPatternSummaryResponse)
def get_ai_pattern_summary(
    current_user: CurrentUser,
    db: DBSession,
) -> AIPatternSummaryResponse:
    """
    Return cached AI pattern summary.
    Use POST /ai-pattern-summary/generate to trigger a refresh.
    """
    summary = db.exec(
        select(AIPatternSummary).where(AIPatternSummary.user_id == current_user.id)
    ).first()
    if not summary:
        return AIPatternSummaryResponse(
            entries_analyzed=0,
            pattern_text=None,
            patterns_json={},
            generated_at="",
            status="idle",
        )
    return AIPatternSummaryResponse(
        entries_analyzed=summary.entries_analyzed,
        pattern_text=summary.pattern_text,
        patterns_json=summary.patterns_json or {},
        generated_at=summary.generated_at.isoformat(),
        status=summary.status,
    )


@router.post("/ai-pattern-summary/generate", response_model=AIPatternSummaryResponse)
def trigger_pattern_summary(
    current_user: CurrentUser,
    db: DBSession,
) -> AIPatternSummaryResponse:
    """
    Trigger AI pattern analysis. Runs as a background task.
    Returns immediately with status=generating.
    """
    summary = db.exec(
        select(AIPatternSummary).where(AIPatternSummary.user_id == current_user.id)
    ).first()

    if summary and summary.status == "generating":
        return AIPatternSummaryResponse(
            entries_analyzed=summary.entries_analyzed,
            pattern_text=summary.pattern_text,
            patterns_json=summary.patterns_json or {},
            generated_at=summary.generated_at.isoformat(),
            status="generating",
        )

    # Launch background task
    try:
        from app.workers.tasks import run_pattern_analysis

        run_pattern_analysis.delay(str(current_user.id))
        # Mark as generating
        if not summary:
            summary = AIPatternSummary(user_id=current_user.id, status="generating")
            db.add(summary)
        else:
            summary.status = "generating"
        db.commit()
        db.refresh(summary)
    except Exception:
        # Synchronous fallback
        import asyncio

        asyncio.run(generate_pattern_summary(current_user.id, db))
        if summary:
            db.refresh(summary)

    return AIPatternSummaryResponse(
        entries_analyzed=summary.entries_analyzed if summary else 0,
        pattern_text=summary.pattern_text if summary else None,
        patterns_json=summary.patterns_json if summary else {},
        generated_at=summary.generated_at.isoformat() if summary and summary.generated_at else "",
        status=summary.status if summary else "generating",
    )
