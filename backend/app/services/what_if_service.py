"""
What-if scenario calculator for recommendations.
Recalculates factor scores and confidence with modified market inputs.
Pure computation - no DB access, no LLM.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Any
import math

@dataclass
class WhatIfResult:
    baseline_confidence: float
    what_if_confidence: float
    confidence_delta: float
    adjusted_price: float
    adjusted_iv: float
    adjusted_iv_rank: float
    dte_days: int
    factor_scores: dict[str, float]  # what-if scores
    baseline_factor_scores: dict[str, float]  # original scores
    factor_deltas: dict[str, float]  # what_if - baseline per factor
    adjusted_max_loss: float | None
    adjusted_max_gain: float | None

def compute_what_if(
    rec: Any,  # Recommendation SQLModel instance
    snapshot: Any | None,  # MarketSnapshot instance
    price_change_pct: float = 0.0,
    iv_change_pct: float = 0.0,
    dte_days: int = 30,
    custom_weights: dict[str, float] | None = None,
) -> WhatIfResult:
    """
    Recalculate scoring with modified inputs.
    price_change_pct: -0.5 to +0.5 (i.e., -50% to +50%)
    iv_change_pct: -0.9 to +2.0
    dte_days: 1 to 365
    """
    from app.services.scoring.engine import (
        score_iv, score_hv_iv, score_event_risk, FACTOR_WEIGHTS
    )

    weights = custom_weights or FACTOR_WEIGHTS

    # Adjust market inputs
    base_price = snapshot.price if snapshot else 100.0
    base_iv = (snapshot.iv_current or 0.30) if snapshot else 0.30
    base_hv = (snapshot.hv_20d or 0.25) if snapshot else 0.25
    base_iv_rank = (snapshot.iv_rank or 50.0) if snapshot else 50.0

    adjusted_price = base_price * (1 + price_change_pct)
    adjusted_iv = max(0.01, base_iv * (1 + iv_change_pct))
    # Recalculate IV rank: simple heuristic – scale proportionally
    adjusted_iv_rank = min(100.0, max(0.0, base_iv_rank * (adjusted_iv / base_iv)))

    # Re-score factors that change with inputs
    new_iv_score = score_iv(adjusted_iv_rank, adjusted_iv_rank).normalized_score
    new_hv_iv_score = score_hv_iv(adjusted_iv, base_hv, base_hv * 1.1).normalized_score

    # Event risk changes with DTE
    base_dte = getattr(snapshot, 'days_to_earnings', None) if snapshot else None
    new_event_risk_score = score_event_risk(
        days_to_earnings=base_dte,
        has_dividend=False,
        days_to_dividend=None,
    ).normalized_score
    # Penalty if DTE is very short (increases event risk)
    if dte_days <= 7:
        new_event_risk_score = max(0, new_event_risk_score - 20)
    elif dte_days <= 14:
        new_event_risk_score = max(0, new_event_risk_score - 10)

    # Factors that don't change with price/IV/DTE
    unchanged_technical = rec.technical_score
    unchanged_liquidity = rec.liquidity_score
    unchanged_portfolio_conflict = rec.portfolio_conflict_score

    what_if_factors = {
        "iv_score": new_iv_score,
        "hv_iv_score": new_hv_iv_score,
        "technical_score": unchanged_technical,
        "liquidity_score": unchanged_liquidity,
        "event_risk_score": new_event_risk_score,
        "portfolio_conflict_score": unchanged_portfolio_conflict,
    }
    baseline_factors = {
        "iv_score": rec.iv_score,
        "hv_iv_score": rec.hv_iv_score,
        "technical_score": rec.technical_score,
        "liquidity_score": rec.liquidity_score,
        "event_risk_score": rec.event_risk_score,
        "portfolio_conflict_score": rec.portfolio_conflict_score,
    }

    # Compute confidence scores
    what_if_confidence = sum(
        what_if_factors[k] * weights.get(k, FACTOR_WEIGHTS.get(k, 0))
        for k in what_if_factors
    )
    # Normalize to 0-100
    what_if_confidence = min(100.0, max(0.0, what_if_confidence))
    factor_deltas = {k: what_if_factors[k] - baseline_factors[k] for k in what_if_factors}

    # Adjust max loss/gain heuristically based on price change
    adjusted_max_loss = None
    adjusted_max_gain = None
    if rec.max_loss_usd is not None:
        adjusted_max_loss = rec.max_loss_usd  # credit spreads: max loss doesn't change with price
    if rec.max_gain_usd is not None:
        # If directional bet, price change affects P&L
        if rec.strategy_type in ("long_call", "bull_call_spread"):
            gain_mult = 1 + price_change_pct * 2  # rough delta approximation
            adjusted_max_gain = max(0, rec.max_gain_usd * gain_mult)
        elif rec.strategy_type in ("long_put", "bear_put_spread"):
            gain_mult = 1 - price_change_pct * 2
            adjusted_max_gain = max(0, rec.max_gain_usd * gain_mult)
        else:
            adjusted_max_gain = rec.max_gain_usd

    return WhatIfResult(
        baseline_confidence=rec.confidence_score,
        what_if_confidence=round(what_if_confidence, 2),
        confidence_delta=round(what_if_confidence - rec.confidence_score, 2),
        adjusted_price=round(adjusted_price, 2),
        adjusted_iv=round(adjusted_iv, 4),
        adjusted_iv_rank=round(adjusted_iv_rank, 1),
        dte_days=dte_days,
        factor_scores=what_if_factors,
        baseline_factor_scores=baseline_factors,
        factor_deltas=factor_deltas,
        adjusted_max_loss=adjusted_max_loss,
        adjusted_max_gain=adjusted_max_gain,
    )
