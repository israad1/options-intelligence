from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class MarketSnapshot(SQLModel, table=True):
    """Point-in-time market data snapshot for a symbol."""

    __tablename__ = "market_snapshots"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    symbol: str = Field(max_length=20, index=True)

    # Price
    price: float
    prev_close: float | None = None
    open_price: float | None = None
    high: float | None = None
    low: float | None = None
    volume: int | None = None
    avg_volume_20d: int | None = None

    # Implied Volatility
    iv_current: float | None = None        # current 30d IV
    iv_rank: float | None = None           # IV rank 0-100 (1yr window)
    iv_percentile: float | None = None     # IV percentile 0-100
    hv_20d: float | None = None            # historical volatility 20d
    hv_60d: float | None = None            # historical volatility 60d
    iv_hv_ratio: float | None = None       # IV/HV — premium/discount indicator

    # Expected Move
    expected_move_1w: float | None = None  # ± absolute
    expected_move_1m: float | None = None  # ± absolute
    expected_move_pct_1w: float | None = None
    expected_move_pct_1m: float | None = None

    # Market structure
    market_cap: float | None = None
    sector: str | None = None
    beta: float | None = None

    # Events
    next_earnings_date: datetime | None = None
    days_to_earnings: int | None = None
    has_dividend: bool = False
    next_dividend_date: datetime | None = None

    # Technical indicators (stored as JSON for flexibility)
    technicals: dict[str, Any] | None = Field(default=None, sa_column=Column(JSON))

    # Metadata
    source: str = Field(default="mock", max_length=50)
    fetched_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc), index=True)


class OptionsChain(SQLModel, table=True):
    """Options chain metadata for a symbol/expiry pair."""

    __tablename__ = "options_chains"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    symbol: str = Field(max_length=20, index=True)
    expiration_date: datetime = Field(index=True)
    days_to_expiry: int
    open_interest: int | None = None
    put_call_ratio: float | None = None
    atm_iv: float | None = None
    fetched_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class OptionsContract(SQLModel, table=True):
    """Individual options contract data point."""

    __tablename__ = "options_contracts"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    chain_id: uuid.UUID = Field(foreign_key="options_chains.id", index=True)
    symbol: str = Field(max_length=20, index=True)
    option_type: str = Field(max_length=4)   # call | put
    strike: float
    expiration_date: datetime
    days_to_expiry: int
    bid: float | None = None
    ask: float | None = None
    last: float | None = None
    mid: float | None = None
    volume: int | None = None
    open_interest: int | None = None
    implied_volatility: float | None = None
    delta: float | None = None
    gamma: float | None = None
    theta: float | None = None
    vega: float | None = None
    rho: float | None = None
    intrinsic_value: float | None = None
    extrinsic_value: float | None = None
    bid_ask_spread_pct: float | None = None   # spread as % of mid — liquidity proxy
    fetched_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
