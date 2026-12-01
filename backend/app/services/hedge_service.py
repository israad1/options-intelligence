"""
Hedge suggestion engine V1.
Analyzes portfolio Greeks and suggests simple, liquid hedges.
"""
from __future__ import annotations
from dataclasses import dataclass
from typing import Any

@dataclass
class HedgeSuggestion:
    hedge_type: str  # "delta_hedge", "vega_hedge", "theta_hedge", "tail_risk"
    priority: str   # "high", "medium", "low"
    title: str
    rationale: str
    suggested_instrument: str   # e.g., "SPY put, 30 DTE, 5% OTM"
    suggested_strategy: str     # e.g., "long_put"
    estimated_cost_pct: str     # e.g., "0.5-1.0% of portfolio"
    size_guidance: str
    risk_reduction: str         # plain english impact

def suggest_hedges(
    total_delta: float,
    total_gamma: float,
    total_theta: float,
    total_vega: float,
    total_value: float,
    positions_count: int,
    account_size_usd: float = 100_000.0,
) -> list[HedgeSuggestion]:
    """
    Rule-based hedge suggestions based on Greeks imbalance.
    Thresholds calibrated for typical retail options portfolio.
    """
    suggestions: list[HedgeSuggestion] = []
    if positions_count == 0:
        return suggestions

    # Normalize Greeks per $100k of portfolio
    scale = 100_000.0 / max(account_size_usd, 1.0)
    norm_delta = total_delta * scale
    norm_vega = total_vega * scale

    # 1. Strong positive delta → SPY put hedge
    if norm_delta > 0.30:
        suggestions.append(HedgeSuggestion(
            hedge_type="delta_hedge",
            priority="high" if norm_delta > 0.60 else "medium",
            title="Reduce Long-Delta Exposure",
            rationale=f"Portfolio net delta of {total_delta:+.2f} creates significant downside risk on a broad market selloff. A 5-10% SPY decline could cause outsized losses.",
            suggested_instrument="SPY put, 30-45 DTE, 5% OTM",
            suggested_strategy="long_put",
            estimated_cost_pct="0.3-0.7% of portfolio",
            size_guidance=f"Buy 1 SPY put contract per ${max(10_000, int(account_size_usd * 0.1)):,} of portfolio value",
            risk_reduction="Offsets ~40-60% of downside delta in a -10% market move",
        ))

    # 2. Strong negative delta → SPY call hedge
    elif norm_delta < -0.30:
        suggestions.append(HedgeSuggestion(
            hedge_type="delta_hedge",
            priority="high" if norm_delta < -0.60 else "medium",
            title="Reduce Short-Delta Exposure",
            rationale=f"Portfolio net delta of {total_delta:+.2f} creates significant upside risk on a market rally.",
            suggested_instrument="SPY call, 30-45 DTE, 5% OTM",
            suggested_strategy="long_call",
            estimated_cost_pct="0.3-0.7% of portfolio",
            size_guidance="Buy 1 SPY call contract per $10,000-15,000 of short-delta exposure",
            risk_reduction="Offsets ~40-60% of upside delta in a +10% market move",
        ))

    # 3. Heavy short vega → VIX hedge
    if norm_vega < -0.20:
        suggestions.append(HedgeSuggestion(
            hedge_type="vega_hedge",
            priority="high" if norm_vega < -0.40 else "medium",
            title="Hedge IV Spike Risk",
            rationale=f"Portfolio net vega of {total_vega:+.2f} means a sudden IV expansion (e.g., VIX spike to 30+) could cause significant mark-to-market losses across all short-premium positions.",
            suggested_instrument="VIX call, 20-30 DTE, 5-10% OTM",
            suggested_strategy="long_call",
            estimated_cost_pct="0.2-0.5% of portfolio",
            size_guidance="Size to cover approximately 20-30% of short vega exposure",
            risk_reduction="Profit on VIX spike offsets losses from IV expansion in short-vega positions",
        ))

    # 4. Tail risk (generic portfolio protection when no specific hedge flagged)
    if positions_count >= 5 and not suggestions:
        suggestions.append(HedgeSuggestion(
            hedge_type="tail_risk",
            priority="low",
            title="Consider Portfolio-Level Tail Risk Hedge",
            rationale=f"With {positions_count} open positions, a portfolio-level hedge can protect against correlated drawdowns during black swan events.",
            suggested_instrument="SPY 5-10% OTM put, 60-90 DTE",
            suggested_strategy="long_put",
            estimated_cost_pct="0.2-0.5% of portfolio per month",
            size_guidance="Size to recover 10-20% of portfolio in a -20% market scenario",
            risk_reduction="Insurance against tail events; small cost relative to protection provided",
        ))

    return suggestions
