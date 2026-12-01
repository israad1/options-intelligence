from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class JournalEntryIn(BaseModel):
    symbol: str = Field(max_length=20)
    strategy_type: str | None = None
    setup_family: str | None = None
    position_id: uuid.UUID | None = None
    recommendation_id: uuid.UUID | None = None

    # Pre-trade
    thesis: str | None = None
    planned_structure: str | None = None
    planned_entry_price: float | None = None
    planned_size: float | None = None
    planned_max_loss: float | None = None
    planned_profit_target: float | None = None

    # Execution
    actual_entry_price: float | None = None
    actual_size: float | None = None
    slippage: float | None = None
    execution_notes: str | None = None

    # Outcome
    outcome: str | None = None
    pnl_usd: float | None = None
    pnl_pct: float | None = None
    hold_duration_days: int | None = None

    # Reflection
    user_notes: str | None = None
    lessons_learned: str | None = None
    what_went_right: str | None = None
    what_went_wrong: str | None = None
    would_take_again: bool | None = None

    # Classification
    tags: list[str] | None = None
    emotion_tag: str | None = None

    entry_date: datetime | None = None


class JournalEntryUpdate(BaseModel):
    thesis: str | None = None
    planned_structure: str | None = None
    actual_entry_price: float | None = None
    actual_size: float | None = None
    slippage: float | None = None
    execution_notes: str | None = None
    outcome: str | None = None
    pnl_usd: float | None = None
    pnl_pct: float | None = None
    hold_duration_days: int | None = None
    user_notes: str | None = None
    lessons_learned: str | None = None
    what_went_right: str | None = None
    what_went_wrong: str | None = None
    would_take_again: bool | None = None
    tags: list[str] | None = None
    emotion_tag: str | None = None


class JournalEntryOut(BaseModel):
    id: uuid.UUID
    symbol: str
    strategy_type: str | None
    setup_family: str | None
    position_id: uuid.UUID | None
    recommendation_id: uuid.UUID | None

    # Pre-trade
    thesis: str | None
    planned_structure: str | None
    planned_entry_price: float | None
    planned_size: float | None
    planned_max_loss: float | None
    planned_profit_target: float | None

    # Execution
    actual_entry_price: float | None
    actual_size: float | None
    slippage: float | None
    execution_notes: str | None

    # Outcome
    outcome: str | None
    pnl_usd: float | None
    pnl_pct: float | None
    hold_duration_days: int | None

    # Reflection
    user_notes: str | None
    lessons_learned: str | None
    what_went_right: str | None
    what_went_wrong: str | None
    would_take_again: bool | None

    # AI Review
    ai_review: str | None
    ai_review_json: dict[str, Any] | None
    ai_reviewed_at: datetime | None

    # Classification
    tags: list[str] | None
    emotion_tag: str | None
    entry_date: datetime
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class JournalListOut(BaseModel):
    items: list[JournalEntryOut]
    total: int
    page: int
    page_size: int


class JournalStatsOut(BaseModel):
    total_trades: int
    win_rate: float
    avg_pnl_usd: float
    avg_pnl_pct: float
    total_pnl_usd: float
    best_trade_pnl: float | None
    worst_trade_pnl: float | None
    avg_hold_days: float | None
    most_common_setup: str | None
    win_rate_by_strategy: dict[str, float]
    pnl_by_month: list[dict[str, Any]]
