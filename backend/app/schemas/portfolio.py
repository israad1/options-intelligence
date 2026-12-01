from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class LegIn(BaseModel):
    option_type: str  # call | put
    strike: float
    expiry: str       # ISO date string
    quantity: int
    direction: str    # long | short
    entry_price: float


class PositionIn(BaseModel):
    symbol: str = Field(max_length=20)
    is_paper: bool = True
    legs: list[LegIn]
    recommendation_id: uuid.UUID | None = None


class PositionOut(BaseModel):
    id: uuid.UUID
    symbol: str
    is_paper: bool
    legs: list[dict[str, Any]] | None
    delta: float | None
    gamma: float | None
    theta: float | None
    vega: float | None
    entry_cost_basis: float | None
    current_value: float | None
    unrealized_pnl: float | None
    unrealized_pnl_pct: float | None
    max_profit: float | None
    max_loss: float | None
    breakeven_prices: list[float] | None
    days_in_trade: int | None
    status: str
    opened_at: datetime
    expiry_date: datetime | None

    model_config = {"from_attributes": True}


class RiskFlag(BaseModel):
    flag_type: str        # concentration | gamma_exposure | expiry_cluster | correlation | etc.
    severity: str         # low | medium | high | critical
    symbol: str | None
    message: str
    suggested_action: str | None


class GreeksBySymbol(BaseModel):
    symbol: str
    sector: str | None
    delta: float
    gamma: float
    theta: float
    vega: float
    weight_pct: float


class ScenarioResult(BaseModel):
    scenario_name: str
    price_change_pct: float
    iv_change_pct: float
    estimated_pnl: float
    estimated_pnl_pct: float


class PortfolioSummaryOut(BaseModel):
    # Aggregate Greeks
    total_delta: float
    total_gamma: float
    total_theta: float
    total_vega: float

    # P&L
    total_value: float
    total_unrealized_pnl: float
    total_unrealized_pnl_pct: float

    # Risk
    max_loss_estimate: float
    portfolio_beta: float | None
    concentration_score: float

    # Breakdown
    greeks_by_symbol: list[GreeksBySymbol]
    risk_flags: list[RiskFlag]
    scenarios: list[ScenarioResult]

    # Expiry clustering
    expirations_this_week: int
    expirations_next_week: int
    positions_count: int
