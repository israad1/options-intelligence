from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class Position(SQLModel, table=True):
    """A single open options or equity position."""

    __tablename__ = "positions"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)
    recommendation_id: uuid.UUID | None = Field(default=None, foreign_key="recommendations.id")

    # Position identity
    symbol: str = Field(max_length=20, index=True)
    is_paper: bool = Field(default=True)

    # For options legs
    legs: list[dict[str, Any]] | None = Field(default=None, sa_column=Column(JSON))
    # Each leg: {option_type, strike, expiry, quantity, direction, entry_price, current_price}

    # Aggregated greeks (updated by background job)
    delta: float | None = None
    gamma: float | None = None
    theta: float | None = None
    vega: float | None = None

    # P&L
    entry_cost_basis: float | None = None   # total debit or credit received
    current_value: float | None = None
    unrealized_pnl: float | None = None
    unrealized_pnl_pct: float | None = None
    max_profit: float | None = None
    max_loss: float | None = None

    # Risk metrics
    breakeven_prices: list[float] | None = Field(default=None, sa_column=Column(JSON))
    days_in_trade: int | None = None

    # Status
    status: str = Field(default="open", max_length=20)  # open | closed | expired
    opened_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc), index=True)
    closed_at: datetime | None = None
    expiry_date: datetime | None = None
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class PortfolioSnapshot(SQLModel, table=True):
    """Time-series snapshot of aggregate portfolio metrics."""

    __tablename__ = "portfolio_snapshots"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)

    # Aggregate Greeks
    total_delta: float | None = None
    total_gamma: float | None = None
    total_theta: float | None = None
    total_vega: float | None = None

    # Portfolio financials
    total_value: float | None = None
    total_unrealized_pnl: float | None = None
    buying_power_used_pct: float | None = None

    # Risk metrics
    max_loss_estimate: float | None = None
    portfolio_beta: float | None = None
    concentration_score: float | None = None   # 0-100, higher = more concentrated

    # Expiry clustering
    expirations_this_week: int | None = None
    expirations_next_week: int | None = None

    # Flags (stored as JSON list of flag dicts)
    risk_flags: list[dict[str, Any]] | None = Field(default=None, sa_column=Column(JSON))

    snapshotted_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), index=True
    )


class GreeksSnapshot(SQLModel, table=True):
    """Per-symbol Greeks snapshot for attribution."""

    __tablename__ = "greeks_snapshots"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    portfolio_snapshot_id: uuid.UUID = Field(
        foreign_key="portfolio_snapshots.id", index=True
    )
    symbol: str = Field(max_length=20)
    sector: str | None = None
    delta: float | None = None
    gamma: float | None = None
    theta: float | None = None
    vega: float | None = None
    notional_value: float | None = None
    weight_pct: float | None = None
