from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class FactorScoreOut(BaseModel):
    factor_name: str
    raw_value: float | None
    normalized_score: float | None
    weight: float | None
    weighted_score: float | None
    direction: str | None
    label: str | None
    detail: str | None

    model_config = {"from_attributes": True}


class RecommendationOut(BaseModel):
    id: uuid.UUID
    symbol: str
    created_at: datetime

    # Direction & strategy
    direction: str
    strategy_type: str

    # Scores
    confidence_score: float
    iv_score: float
    liquidity_score: float
    technical_score: float
    event_risk_score: float
    portfolio_conflict_score: float
    hv_iv_score: float

    # Levels
    target_price: float | None
    invalidation_price: float | None
    expected_move_pct: float | None

    # Sizing
    size_pct: float
    max_loss_usd: float | None
    max_gain_usd: float | None

    # Portfolio impact
    delta_impact: float | None
    portfolio_impact_score: float | None

    # Explanations
    summary: str | None
    explanation_json: dict[str, Any] | None

    # Status
    status: str

    # Factor breakdown
    factor_scores: list[FactorScoreOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class RecommendationListOut(BaseModel):
    items: list[RecommendationOut]
    total: int
    page: int
    page_size: int


class GenerateRecommendationRequest(BaseModel):
    symbol: str = Field(max_length=20)
    force_refresh: bool = False


class RecommendationFeedQuery(BaseModel):
    symbols: list[str] | None = None
    min_confidence: float | None = Field(default=None, ge=0, le=100)
    direction: str | None = None
    strategy_type: str | None = None
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)
