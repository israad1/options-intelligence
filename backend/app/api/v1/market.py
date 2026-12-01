from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Any
from sqlmodel import Session, select

from app.core.deps import CurrentUser, get_db
from app.services.market_data.provider import get_market_data_provider
from app.models.recommendation import Recommendation

router = APIRouter(prefix="/market", tags=["market"])


class SnapshotOut(BaseModel):
    symbol: str
    price: float
    iv_rank: float | None
    iv_current: float | None
    hv_20d: float | None
    expected_move_pct_1m: float | None
    days_to_earnings: int | None
    sector: str | None
    technicals: dict[str, Any] | None
    source: str


@router.get("/snapshot/{symbol}", response_model=SnapshotOut)
async def get_snapshot(symbol: str, current_user: CurrentUser) -> SnapshotOut:
    provider = get_market_data_provider()
    data = await provider.get_snapshot(symbol.upper())
    return SnapshotOut(**{k: data.get(k) for k in SnapshotOut.model_fields})


class RegimeOut(BaseModel):
    regime: str                        # TRENDING_BULL | TRENDING_BEAR | HIGH_VOL | RANGE_BOUND | MIXED
    confidence: float                  # 0–100
    label: str                         # human-readable label
    description: str
    dominant_direction: str            # bullish | bearish | mixed
    avg_iv_score: float
    avg_technical_score: float
    avg_confidence_score: float
    signal_count: int
    bull_pct: float
    bear_pct: float
    strategy_suggestion: str


@router.get("/regime", response_model=RegimeOut)
def get_market_regime(current_user: CurrentUser, db: Session = Depends(get_db)) -> RegimeOut:
    """
    Classify the current market regime from aggregate scoring data across
    the user's recent recommendations (last 20 scored setups).
    Pure computation — no LLM, no external API call.
    """
    recs = db.exec(
        select(Recommendation)
        .where(Recommendation.user_id == current_user.id)
        .order_by(Recommendation.created_at.desc())  # type: ignore[arg-type]
        .limit(20)
    ).all()

    if not recs:
        return RegimeOut(
            regime="MIXED",
            confidence=0,
            label="Insufficient Data",
            description="Generate signals on your watchlist to detect the current market regime.",
            dominant_direction="mixed",
            avg_iv_score=0,
            avg_technical_score=0,
            avg_confidence_score=0,
            signal_count=0,
            bull_pct=0,
            bear_pct=0,
            strategy_suggestion="Run a watchlist scan to populate regime data.",
        )

    n = len(recs)
    avg_iv = sum(r.iv_score for r in recs) / n
    avg_tech = sum(r.technical_score for r in recs) / n
    avg_conf = sum(r.confidence_score for r in recs) / n
    bull_count = sum(1 for r in recs if r.direction == "bullish")
    bear_count = sum(1 for r in recs if r.direction == "bearish")
    bull_pct = bull_count / n * 100
    bear_pct = bear_count / n * 100

    dominant = "bullish" if bull_pct > 55 else "bearish" if bear_pct > 55 else "mixed"

    # Classify regime
    if avg_iv >= 65:
        regime = "HIGH_VOL"
        label = "High Volatility"
        description = (
            f"IV rank is elevated across {n} recent setups (avg {avg_iv:.0f}/100). "
            "Premium is rich — ideal conditions for selling strategies."
        )
        suggestion = "Favor premium-selling: iron condors, covered calls, cash-secured puts."
        conf = min(100, 50 + avg_iv * 0.5)
    elif avg_iv <= 35 and avg_tech < 50:
        regime = "RANGE_BOUND"
        label = "Range-Bound / Low Vol"
        description = (
            f"IV rank is compressed (avg {avg_iv:.0f}/100) with weak directional conviction. "
            "The market is coiling — breakout plays or long vol may be optimal."
        )
        suggestion = "Consider long straddles, calendar spreads, or wait for a cleaner trend."
        conf = min(100, 50 + (100 - avg_iv) * 0.3)
    elif dominant == "bullish" and avg_tech >= 60:
        regime = "TRENDING_BULL"
        label = "Trending Bull"
        description = (
            f"{bull_pct:.0f}% of recent signals are bullish with strong technical scores "
            f"(avg {avg_tech:.0f}/100). Momentum is on the side of calls and debit spreads."
        )
        suggestion = "Favor bull call spreads, long calls, or naked puts on dips."
        conf = min(100, 40 + bull_pct * 0.5 + avg_tech * 0.2)
    elif dominant == "bearish" and avg_tech >= 60:
        regime = "TRENDING_BEAR"
        label = "Trending Bear"
        description = (
            f"{bear_pct:.0f}% of recent signals are bearish with strong technical scores "
            f"(avg {avg_tech:.0f}/100). Downside momentum is dominant."
        )
        suggestion = "Favor bear put spreads, long puts, or covered calls on rallies."
        conf = min(100, 40 + bear_pct * 0.5 + avg_tech * 0.2)
    else:
        regime = "MIXED"
        label = "Mixed / Transitional"
        description = (
            f"Signals are split ({bull_pct:.0f}% bull / {bear_pct:.0f}% bear) with moderate "
            "conviction. The market is in transition — size down and wait for clarity."
        )
        suggestion = "Reduce position size, prefer defined-risk spreads, avoid naked options."
        conf = 35.0

    return RegimeOut(
        regime=regime,
        confidence=round(conf, 1),
        label=label,
        description=description,
        dominant_direction=dominant,
        avg_iv_score=round(avg_iv, 1),
        avg_technical_score=round(avg_tech, 1),
        avg_confidence_score=round(avg_conf, 1),
        signal_count=n,
        bull_pct=round(bull_pct, 1),
        bear_pct=round(bear_pct, 1),
        strategy_suggestion=suggestion,
    )


@router.get("/options-chain/{symbol}")
async def get_options_chain(
    symbol: str,
    current_user: CurrentUser,
    expiry_days: int = 45,
) -> dict[str, Any]:
    provider = get_market_data_provider()
    return await provider.get_options_chain(symbol.upper(), expiry_days)
