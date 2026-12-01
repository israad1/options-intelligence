"""
Re-score existing recommendations with custom weight profiles.
Non-destructive: adds custom_confidence_score, does not overwrite confidence_score.
"""
from __future__ import annotations
from typing import Any

DEFAULT_WEIGHTS = {
    "iv_score": 0.25,
    "hv_iv_score": 0.15,
    "technical_score": 0.20,
    "liquidity_score": 0.15,
    "event_risk_score": 0.15,
    "portfolio_conflict_score": 0.10,
}

def rescore_recommendation(
    rec: Any,  # Recommendation instance
    weights: dict[str, float],
) -> float:
    """
    Apply custom weights to existing factor scores.
    Returns new confidence score (0-100).
    Weights must sum to 1.0 (validated at API layer).
    """
    factor_values = {
        "iv_score": rec.iv_score or 0.0,
        "hv_iv_score": rec.hv_iv_score or 0.0,
        "technical_score": rec.technical_score or 0.0,
        "liquidity_score": rec.liquidity_score or 0.0,
        "event_risk_score": rec.event_risk_score or 0.0,
        "portfolio_conflict_score": rec.portfolio_conflict_score or 0.0,
    }
    # Normalize weights to ensure they sum to 1.0
    total_weight = sum(weights.get(k, 0) for k in DEFAULT_WEIGHTS)
    if total_weight <= 0:
        return rec.confidence_score

    custom_score = sum(
        factor_values[k] * (weights.get(k, 0) / total_weight)
        for k in DEFAULT_WEIGHTS
    )
    return round(min(100.0, max(0.0, custom_score)), 2)

def validate_weights(weights: dict[str, float]) -> tuple[bool, str]:
    """Validate weight dict. Returns (is_valid, error_message)."""
    VALID_KEYS = set(DEFAULT_WEIGHTS.keys())
    if not set(weights.keys()).issubset(VALID_KEYS):
        invalid = set(weights.keys()) - VALID_KEYS
        return False, f"Unknown weight keys: {invalid}"
    if any(v < 0 for v in weights.values()):
        return False, "All weights must be non-negative"
    total = sum(weights.values())
    if not (0.99 <= total <= 1.01):
        return False, f"Weights must sum to 1.0 (got {total:.4f})"
    return True, ""
