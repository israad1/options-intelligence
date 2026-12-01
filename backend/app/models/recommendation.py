from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Column
from sqlalchemy import JSON
from sqlmodel import Field, SQLModel


class Recommendation(SQLModel, table=True):
    """
    Core recommendation object. Deterministic scoring + optional LLM explanation.
    All scoring fields are computed by the scoring engine — no LLM involvement.
    """

    __tablename__ = "recommendations"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)
    symbol: str = Field(max_length=20, index=True)
    snapshot_id: uuid.UUID | None = Field(default=None, foreign_key="market_snapshots.id")

    # ── Direction & Strategy ─────────────────────────────────────────────────
    direction: str = Field(max_length=20)  # bullish | bearish | neutral
    strategy_type: str = Field(max_length=50)  # covered_call | cash_secured_put | iron_condor | etc.

    # ── Scores (all 0-100, deterministic) ───────────────────────────────────
    confidence_score: float          # final weighted score
    iv_score: float                  # IV rank / premium opportunity
    liquidity_score: float           # bid/ask, volume, OI
    technical_score: float           # momentum, trend, support/resistance
    event_risk_score: float          # earnings proximity, dividend risk
    portfolio_conflict_score: float  # concentration, correlation penalty
    hv_iv_score: float               # HV vs IV comparison

    # ── Target & Invalidation ───────────────────────────────────────────────
    target_price: float | None = None
    invalidation_price: float | None = None
    expected_move_pct: float | None = None

    # ── Position Sizing ──────────────────────────────────────────────────────
    size_pct: float                  # % of account to allocate
    max_loss_usd: float | None = None
    max_gain_usd: float | None = None

    # ── Portfolio Impact ─────────────────────────────────────────────────────
    delta_impact: float | None = None
    portfolio_impact_score: float | None = None  # 0-100 how much this changes portfolio risk

    # ── Explanation (LLM-generated, nullable) ────────────────────────────────
    summary: str | None = Field(default=None)  # 2-3 sentence human summary
    explanation_json: dict[str, Any] | None = Field(
        default=None, sa_column=Column(JSON)
    )
    # Schema of explanation_json:
    # {
    #   "bullish_factors": [str],
    #   "bearish_factors": [str],
    #   "risks": [str],
    #   "strategy_rationale": str,
    #   "sizing_rationale": str,
    #   "comparable_setups": [str],
    # }

    # ── Score Delta Tracking (for badge) ─────────────────────────────────────
    previous_confidence_score: float | None = None
    score_delta: float | None = None

    # ── Custom Score Overlay (non-destructive re-score) ───────────────────────
    custom_confidence_score: float | None = None
    custom_profile_id: uuid.UUID | None = Field(
        default=None, foreign_key="score_weight_profile.id"
    )
    custom_weights_snapshot: dict | None = Field(
        default=None, sa_column=Column(JSON, nullable=True)
    )

    # ── Status ───────────────────────────────────────────────────────────────
    status: str = Field(default="active", max_length=20)
    # active | stale | acted | dismissed | expired

    # ── Metadata ─────────────────────────────────────────────────────────────
    engine_version: str = Field(default="1.0.0", max_length=20)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc), index=True)
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    expires_at: datetime | None = Field(default=None)


class RecommendationFactorScore(SQLModel, table=True):
    """Individual factor breakdown for full auditability."""

    __tablename__ = "recommendation_factor_scores"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    recommendation_id: uuid.UUID = Field(
        foreign_key="recommendations.id", index=True
    )
    factor_name: str = Field(max_length=100)
    raw_value: float | None = None    # raw metric value (e.g. IV rank = 78.4)
    normalized_score: float | None = None  # 0-100
    weight: float | None = None           # weight applied in final score
    weighted_score: float | None = None
    direction: str | None = None          # bullish | bearish | neutral | n/a
    label: str | None = None             # human label e.g. "High IV Rank"
    detail: str | None = None            # one-line note
