"""
Options Opportunity Scoring Engine
===================================
All logic here is deterministic. No LLM calls. Every score is auditable.

Score scale: 0–100 (higher = more favorable opportunity).
Final confidence_score = weighted average of component scores.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Any

# ── Factor weights (must sum to 1.0) ─────────────────────────────────────────
FACTOR_WEIGHTS = {
    "iv_score": 0.25,
    "hv_iv_score": 0.15,
    "technical_score": 0.20,
    "liquidity_score": 0.15,
    "event_risk_score": 0.15,
    "portfolio_conflict_score": 0.10,
}

assert abs(sum(FACTOR_WEIGHTS.values()) - 1.0) < 1e-9, "Weights must sum to 1.0"


@dataclass
class FactorResult:
    factor_name: str
    raw_value: float | None
    normalized_score: float        # 0–100
    weight: float
    direction: str                 # bullish | bearish | neutral | n/a
    label: str
    detail: str

    @property
    def weighted_score(self) -> float:
        return self.normalized_score * self.weight


@dataclass
class ScoringResult:
    symbol: str
    confidence_score: float
    direction: str
    strategy_type: str
    factors: list[FactorResult] = field(default_factory=list)

    # Derived prices
    target_price: float | None = None
    invalidation_price: float | None = None
    expected_move_pct: float | None = None

    # Sizing
    size_pct: float = 0.0
    max_loss_usd: float | None = None

    # Score components (convenience access)
    iv_score: float = 0.0
    hv_iv_score: float = 0.0
    technical_score: float = 0.0
    liquidity_score: float = 0.0
    event_risk_score: float = 0.0
    portfolio_conflict_score: float = 0.0

    def to_factor_dicts(self) -> list[dict[str, Any]]:
        return [
            {
                "factor_name": f.factor_name,
                "raw_value": f.raw_value,
                "normalized_score": f.normalized_score,
                "weight": f.weight,
                "weighted_score": f.weighted_score,
                "direction": f.direction,
                "label": f.label,
                "detail": f.detail,
            }
            for f in self.factors
        ]


def _clamp(value: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, value))


# ── Individual factor scorers ─────────────────────────────────────────────────

def score_iv(iv_rank: float | None, iv_percentile: float | None) -> FactorResult:
    """
    High IV rank = rich premium = favorable for selling strategies.
    Low IV rank = cheap options = favorable for buying strategies.
    We score this as: how elevated is IV relative to its history.
    Score 70+ = elevated premium opportunity.
    """
    if iv_rank is None:
        return FactorResult(
            "iv_score", None, 50.0,
            FACTOR_WEIGHTS["iv_score"], "neutral",
            "IV Rank Unknown", "No IV rank data available"
        )

    # Use iv_rank directly (0–100 scale)
    score = _clamp(iv_rank)

    if score >= 70:
        label, direction = "High IV Rank", "bearish"  # bearish on vol = sell premium
        detail = f"IV rank {iv_rank:.1f} — rich premium environment"
    elif score >= 40:
        label, direction = "Moderate IV Rank", "neutral"
        detail = f"IV rank {iv_rank:.1f} — fair premium"
    else:
        label, direction = "Low IV Rank", "bullish"   # bullish on vol = buy premium
        detail = f"IV rank {iv_rank:.1f} — cheap options, favor long vol"

    return FactorResult(
        "iv_score", iv_rank, score,
        FACTOR_WEIGHTS["iv_score"], direction, label, detail
    )


def score_hv_iv(
    iv_current: float | None,
    hv_20d: float | None,
    hv_60d: float | None,
) -> FactorResult:
    """
    Compare implied vs realized volatility.
    IV >> HV: options are expensive, premium selling favored → score high.
    IV << HV: options cheap relative to realized moves → score low.
    Score = 50 + 50 * tanh((IV/HV - 1) * 2)
    """
    if iv_current is None or (hv_20d is None and hv_60d is None):
        return FactorResult(
            "hv_iv_score", None, 50.0,
            FACTOR_WEIGHTS["hv_iv_score"], "neutral",
            "HV/IV Unknown", "Cannot compare HV vs IV"
        )

    hv = hv_20d if hv_20d is not None else hv_60d
    assert hv is not None
    if hv == 0:
        return FactorResult(
            "hv_iv_score", None, 50.0,
            FACTOR_WEIGHTS["hv_iv_score"], "neutral",
            "HV Zero", "Historical vol is zero — skip"
        )

    ratio = iv_current / hv
    # tanh curve: ratio=1 → score=50, ratio=2 → score≈96, ratio=0.5 → score≈4
    score = _clamp(50.0 + 50.0 * math.tanh((ratio - 1.0) * 1.5))
    raw = ratio

    if ratio > 1.3:
        label, direction = "IV Premium to HV", "bearish"
        detail = f"IV is {ratio:.2f}x realized vol — sell premium opportunity"
    elif ratio < 0.8:
        label, direction = "IV Discount to HV", "bullish"
        detail = f"IV is {ratio:.2f}x realized vol — buy premium opportunity"
    else:
        label, direction = "IV Near Realized", "neutral"
        detail = f"IV/HV ratio {ratio:.2f} — near fair value"

    return FactorResult(
        "hv_iv_score", raw, score,
        FACTOR_WEIGHTS["hv_iv_score"], direction, label, detail
    )


def score_technical(technicals: dict[str, Any] | None) -> FactorResult:
    """
    Composite technical score from:
    - RSI (momentum)
    - Price vs 20/50 EMA (trend)
    - ATR-based range compression (breakout setup)
    - Distance to support/resistance
    """
    if not technicals:
        return FactorResult(
            "technical_score", None, 50.0,
            FACTOR_WEIGHTS["technical_score"], "neutral",
            "No Technicals", "Technical data unavailable"
        )

    sub_scores: list[float] = []

    # RSI contribution (0-100)
    rsi = technicals.get("rsi_14")
    if rsi is not None:
        # RSI 30-70 = neutral (score 50), <30 oversold (score 80), >70 overbought (score 20)
        if rsi < 30:
            sub_scores.append(80.0)
        elif rsi > 70:
            sub_scores.append(20.0)
        else:
            # Linear mapping: 50 RSI → 50 score
            sub_scores.append(50.0 + (50 - rsi) * 0.5)

    # Price vs EMA trend
    price = technicals.get("price")
    ema20 = technicals.get("ema_20")
    ema50 = technicals.get("ema_50")

    if price is not None and ema20 is not None and ema50 is not None:
        above_both = price > ema20 and price > ema50
        below_both = price < ema20 and price < ema50
        if above_both:
            sub_scores.append(75.0)
        elif below_both:
            sub_scores.append(25.0)
        else:
            sub_scores.append(50.0)

    # MACD signal
    macd = technicals.get("macd_histogram")
    if macd is not None:
        if macd > 0:
            sub_scores.append(65.0)
        elif macd < 0:
            sub_scores.append(35.0)
        else:
            sub_scores.append(50.0)

    score = _clamp(sum(sub_scores) / len(sub_scores)) if sub_scores else 50.0

    rsi_display = f"RSI {rsi:.0f}" if rsi else "N/A"
    if score >= 65:
        label, direction = "Bullish Technicals", "bullish"
        detail = f"{rsi_display} — bullish momentum"
    elif score <= 35:
        label, direction = "Bearish Technicals", "bearish"
        detail = f"{rsi_display} — bearish momentum"
    else:
        label, direction = "Neutral Technicals", "neutral"
        detail = f"{rsi_display} — no clear directional edge"

    return FactorResult(
        "technical_score", score, score,
        FACTOR_WEIGHTS["technical_score"], direction, label, detail
    )


def score_liquidity(
    bid_ask_spread_pct: float | None,
    volume: int | None,
    open_interest: int | None,
) -> FactorResult:
    """
    Options liquidity score:
    - Tight bid/ask spread (<1% = excellent, >5% = poor)
    - Volume (>500 = good, <50 = poor)
    - Open interest (>1000 = liquid, <100 = illiquid)
    """
    sub_scores: list[float] = []

    if bid_ask_spread_pct is not None:
        # <0.5% → 100, 5% → 0
        spread_score = _clamp(100 - bid_ask_spread_pct * 20)
        sub_scores.append(spread_score)

    if volume is not None:
        # log scale: vol 50 → ~30, vol 500 → ~70, vol 5000 → ~100
        if volume <= 0:
            vol_score = 0.0
        else:
            vol_score = _clamp(min(100, math.log10(volume + 1) * 35))
        sub_scores.append(vol_score)

    if open_interest is not None:
        if open_interest <= 0:
            oi_score = 0.0
        else:
            oi_score = _clamp(min(100, math.log10(open_interest + 1) * 30))
        sub_scores.append(oi_score)

    if not sub_scores:
        return FactorResult(
            "liquidity_score", None, 40.0,
            FACTOR_WEIGHTS["liquidity_score"], "neutral",
            "Liquidity Unknown", "No liquidity data"
        )

    score = sum(sub_scores) / len(sub_scores)

    if score >= 70:
        label = "Highly Liquid"
        detail = f"Spread {bid_ask_spread_pct:.2f}%" if bid_ask_spread_pct else "Good volume/OI"
    elif score >= 40:
        label = "Adequate Liquidity"
        detail = "Moderate liquidity — check fills carefully"
    else:
        label = "Low Liquidity"
        detail = "Wide spreads or thin OI — execution risk"

    return FactorResult(
        "liquidity_score", bid_ask_spread_pct, score,
        FACTOR_WEIGHTS["liquidity_score"], "neutral", label, detail
    )


def score_event_risk(
    days_to_earnings: int | None,
    has_dividend: bool = False,
    days_to_dividend: int | None = None,
) -> FactorResult:
    """
    Event risk penalty:
    - Earnings within 7 days: high risk (penalize score unless this IS the play)
    - Earnings within 30 days: moderate risk
    - Dividend within 2 days: assignment risk
    Score convention: HIGH score = LOW risk (safer environment for premium selling)
    """
    score = 100.0  # start at 100, subtract penalties

    details: list[str] = []

    if days_to_earnings is not None:
        if days_to_earnings <= 2:
            score -= 60
            details.append(f"Earnings in {days_to_earnings}d — extreme event risk")
        elif days_to_earnings <= 7:
            score -= 40
            details.append(f"Earnings in {days_to_earnings}d — high event risk")
        elif days_to_earnings <= 21:
            score -= 20
            details.append(f"Earnings in {days_to_earnings}d — moderate event risk")
        elif days_to_earnings <= 45:
            score -= 5
            details.append(f"Earnings in {days_to_earnings}d — minor event risk")

    if has_dividend and days_to_dividend is not None and days_to_dividend <= 3:
        score -= 20
        details.append(f"Ex-dividend in {days_to_dividend}d — assignment risk")

    score = _clamp(score)
    detail = " | ".join(details) if details else "No near-term events"

    if score >= 80:
        label = "Low Event Risk"
    elif score >= 50:
        label = "Moderate Event Risk"
    else:
        label = "High Event Risk"

    return FactorResult(
        "event_risk_score", days_to_earnings, score,
        FACTOR_WEIGHTS["event_risk_score"], "neutral", label, detail
    )


def score_portfolio_conflict(
    symbol: str,
    existing_symbols: list[str],
    existing_sector: str | None,
    symbol_sector: str | None,
    max_position_pct: float = 5.0,
    current_symbol_weight_pct: float = 0.0,
) -> FactorResult:
    """
    Portfolio conflict penalty:
    - Already heavily concentrated in this symbol
    - Already concentrated in this sector
    Score: HIGH = low conflict (good portfolio fit)
    """
    score = 100.0
    details: list[str] = []

    # Symbol concentration
    symbol_count = existing_symbols.count(symbol)
    if symbol_count >= 3:
        score -= 50
        details.append(f"Already {symbol_count} positions in {symbol}")
    elif symbol_count >= 2:
        score -= 25
        details.append(f"Already {symbol_count} positions in {symbol}")
    elif symbol_count == 1:
        score -= 10
        details.append(f"Existing {symbol} position")

    # Weight check
    if current_symbol_weight_pct > max_position_pct * 2:
        score -= 30
        details.append(f"{symbol} at {current_symbol_weight_pct:.1f}% — over limit")

    # Sector concentration (simplified)
    if symbol_sector and existing_symbols:
        # Would need sector data for each symbol — approximate here
        pass

    score = _clamp(score)
    detail = " | ".join(details) if details else "No portfolio conflicts"

    if score >= 80:
        label = "Good Portfolio Fit"
    elif score >= 50:
        label = "Moderate Conflict"
    else:
        label = "High Portfolio Conflict"

    return FactorResult(
        "portfolio_conflict_score", current_symbol_weight_pct, score,
        FACTOR_WEIGHTS["portfolio_conflict_score"], "neutral", label, detail
    )


# ── Strategy selector ─────────────────────────────────────────────────────────

def select_strategy(
    iv_score: float,
    hv_iv_score: float,
    technical_score: float,
    days_to_earnings: int | None,
    direction: str,
) -> str:
    """
    Rule-based strategy selection. No LLM involved.

    Rules (priority order):
    1. Earnings within 5 days AND high IV → iron_condor or short_strangle
    2. High IV (>70) + neutral direction → cash_secured_put or covered_call
    3. High IV + bearish → bear_call_spread
    4. High IV + bullish → bull_put_spread
    5. Low IV + bullish → long_call or bull_call_spread
    6. Low IV + bearish → long_put or bear_put_spread
    7. Neutral IV + neutral → iron_condor
    """
    near_earnings = days_to_earnings is not None and days_to_earnings <= 5
    high_iv = iv_score >= 65
    low_iv = iv_score <= 35

    if near_earnings and high_iv:
        return "iron_condor"

    if high_iv:
        if direction == "bullish":
            return "bull_put_spread"
        elif direction == "bearish":
            return "bear_call_spread"
        else:
            return "iron_condor"

    if low_iv:
        if direction == "bullish":
            return "bull_call_spread"
        elif direction == "bearish":
            return "bear_put_spread"
        else:
            return "long_straddle"

    # Moderate IV
    if direction == "bullish":
        return "bull_put_spread"
    elif direction == "bearish":
        return "bear_call_spread"
    return "iron_condor"


# ── Position sizer ────────────────────────────────────────────────────────────

def size_position(
    confidence_score: float,
    account_size_usd: float,
    max_position_pct: float,
    portfolio_conflict_score: float,
    event_risk_score: float,
) -> tuple[float, float | None]:
    """
    Kelly-inspired fractional sizing:
    base_size = max_position_pct * (confidence_score / 100)
    Apply risk penalty from event risk and portfolio conflict.

    Returns: (size_pct, max_loss_usd)
    """
    base_size = max_position_pct * (confidence_score / 100.0)

    # Risk penalty multiplier
    risk_penalty = (event_risk_score / 100.0) * (portfolio_conflict_score / 100.0)
    adjusted_size = base_size * risk_penalty

    # Minimum floor and cap
    adjusted_size = max(0.5, min(adjusted_size, max_position_pct))

    max_loss_usd = account_size_usd * (adjusted_size / 100.0) * 0.5  # assume 50% max loss on position

    return round(adjusted_size, 2), round(max_loss_usd, 2)


# ── Direction detector ────────────────────────────────────────────────────────

def detect_direction(technical_score: float, hv_iv_score: float) -> str:
    """Simple rule: technicals dominate direction, IV/HV influences confidence."""
    if technical_score >= 60:
        return "bullish"
    elif technical_score <= 40:
        return "bearish"
    return "neutral"


# ── Main entry point ──────────────────────────────────────────────────────────

def score_opportunity(
    symbol: str,
    snapshot: dict[str, Any],
    existing_positions: list[str] | None = None,
    account_size_usd: float = 100_000.0,
    max_position_pct: float = 5.0,
) -> ScoringResult:
    """
    Full scoring pipeline for a symbol given its market snapshot.

    snapshot keys (all optional except symbol):
        iv_rank, iv_percentile, iv_current, hv_20d, hv_60d,
        bid_ask_spread_pct, volume, open_interest,
        technicals (dict), days_to_earnings, has_dividend,
        days_to_dividend, sector
    """
    existing_symbols = existing_positions or []

    # Score each factor
    iv_factor = score_iv(snapshot.get("iv_rank"), snapshot.get("iv_percentile"))
    hv_iv_factor = score_hv_iv(
        snapshot.get("iv_current"),
        snapshot.get("hv_20d"),
        snapshot.get("hv_60d"),
    )
    tech_factor = score_technical(snapshot.get("technicals"))
    liq_factor = score_liquidity(
        snapshot.get("bid_ask_spread_pct"),
        snapshot.get("volume"),
        snapshot.get("open_interest"),
    )
    event_factor = score_event_risk(
        snapshot.get("days_to_earnings"),
        snapshot.get("has_dividend", False),
        snapshot.get("days_to_dividend"),
    )
    conflict_factor = score_portfolio_conflict(
        symbol,
        existing_symbols,
        snapshot.get("sector"),
        snapshot.get("sector"),
        max_position_pct,
    )

    factors = [iv_factor, hv_iv_factor, tech_factor, liq_factor, event_factor, conflict_factor]

    # Weighted confidence score
    confidence = sum(f.weighted_score for f in factors)
    confidence = _clamp(confidence)

    # Direction and strategy
    direction = detect_direction(tech_factor.normalized_score, hv_iv_factor.normalized_score)
    strategy = select_strategy(
        iv_factor.normalized_score,
        hv_iv_factor.normalized_score,
        tech_factor.normalized_score,
        snapshot.get("days_to_earnings"),
        direction,
    )

    # Position sizing
    size_pct, max_loss_usd = size_position(
        confidence,
        account_size_usd,
        max_position_pct,
        conflict_factor.normalized_score,
        event_factor.normalized_score,
    )

    # Expected move
    em_pct = snapshot.get("expected_move_pct_1m")
    price = snapshot.get("price", 100.0)
    target = None
    invalidation = None

    if price and em_pct:
        if direction == "bullish":
            target = round(price * (1 + em_pct / 100), 2)
            invalidation = round(price * (1 - em_pct / 200), 2)
        elif direction == "bearish":
            target = round(price * (1 - em_pct / 100), 2)
            invalidation = round(price * (1 + em_pct / 200), 2)

    return ScoringResult(
        symbol=symbol,
        confidence_score=round(confidence, 2),
        direction=direction,
        strategy_type=strategy,
        factors=factors,
        target_price=target,
        invalidation_price=invalidation,
        expected_move_pct=em_pct,
        size_pct=size_pct,
        max_loss_usd=max_loss_usd,
        iv_score=iv_factor.normalized_score,
        hv_iv_score=hv_iv_factor.normalized_score,
        technical_score=tech_factor.normalized_score,
        liquidity_score=liq_factor.normalized_score,
        event_risk_score=event_factor.normalized_score,
        portfolio_conflict_score=conflict_factor.normalized_score,
    )
