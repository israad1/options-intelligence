"""
Find similar past journal entries for a given recommendation.
Similarity scoring: symbol match (40%), strategy match (30%), direction match (20%), sector match (10%).
"""
from __future__ import annotations
from dataclasses import dataclass
from typing import Any
from sqlmodel import Session, select
from app.models.journal import JournalEntry
import uuid

@dataclass
class SimilarTrade:
    entry_id: str
    symbol: str
    strategy_type: str | None
    direction: str | None
    outcome: str | None
    pnl_usd: float | None
    pnl_pct: float | None
    similarity_score: float  # 0-1
    similarity_reasons: list[str]
    entry_date: str
    hold_duration_days: int | None
    thesis: str | None

def find_similar_trades(
    recommendation_symbol: str,
    recommendation_strategy: str,
    recommendation_direction: str,
    recommendation_sector: str | None,
    user_id: uuid.UUID,
    db: Session,
    limit: int = 5,
) -> list[SimilarTrade]:
    """
    Query journal entries and score by similarity to recommendation.
    Returns top N most similar closed trades.
    """
    entries = db.exec(
        select(JournalEntry)
        .where(JournalEntry.user_id == user_id)
        .where(JournalEntry.outcome.in_(["win", "loss", "scratch"]))  # only closed trades
        .order_by(JournalEntry.entry_date.desc())
        .limit(100)
    ).all()

    scored = []
    for entry in entries:
        score, reasons = _score_similarity(
            entry,
            recommendation_symbol,
            recommendation_strategy,
            recommendation_direction,
            recommendation_sector,
        )
        if score > 0.1:  # minimum relevance threshold
            scored.append(SimilarTrade(
                entry_id=str(entry.id),
                symbol=entry.symbol,
                strategy_type=entry.strategy_type,
                direction=None,  # journal entries don't store direction directly
                outcome=entry.outcome,
                pnl_usd=entry.pnl_usd,
                pnl_pct=entry.pnl_pct,
                similarity_score=round(score, 3),
                similarity_reasons=reasons,
                entry_date=str(entry.entry_date),
                hold_duration_days=entry.hold_duration_days,
                thesis=entry.thesis,
            ))

    scored.sort(key=lambda x: x.similarity_score, reverse=True)
    return scored[:limit]

def _score_similarity(
    entry: JournalEntry,
    symbol: str,
    strategy: str,
    direction: str,
    sector: str | None,
) -> tuple[float, list[str]]:
    score = 0.0
    reasons = []

    # Symbol exact match (highest weight)
    if entry.symbol == symbol:
        score += 0.40
        reasons.append(f"Same symbol ({symbol})")

    # Strategy match
    if entry.strategy_type == strategy:
        score += 0.30
        reasons.append(f"Same strategy ({strategy.replace('_', ' ').title()})")
    elif entry.strategy_type and _same_strategy_family(entry.strategy_type, strategy):
        score += 0.15
        reasons.append("Similar strategy family")

    # Setup family as proxy for direction
    if entry.setup_family and direction.lower() in (entry.setup_family or "").lower():
        score += 0.20
        reasons.append(f"Same direction ({direction})")

    # Sector match (if available in setup_family or notes)
    if sector and entry.symbol != symbol:
        # crude: check if thesis mentions sector
        if sector.lower() in (entry.thesis or "").lower():
            score += 0.10
            reasons.append(f"Same sector ({sector})")

    return score, reasons

def _same_strategy_family(a: str, b: str) -> bool:
    credit = {"bull_put_spread", "bear_call_spread", "iron_condor", "short_strangle", "covered_call", "cash_secured_put"}
    debit = {"bull_call_spread", "bear_put_spread", "long_straddle"}
    naked = {"long_call", "long_put"}
    for family in [credit, debit, naked]:
        if a in family and b in family:
            return True
    return False
