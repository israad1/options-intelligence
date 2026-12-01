from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class JournalEntry(SQLModel, table=True):
    """
    A complete trade journal entry capturing thesis, execution, outcome, and learning.
    Supports pre-trade planning through post-trade review.
    """

    __tablename__ = "journal_entries"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)
    position_id: uuid.UUID | None = Field(default=None, foreign_key="positions.id")
    recommendation_id: uuid.UUID | None = Field(default=None, foreign_key="recommendations.id")

    # Symbol & strategy
    symbol: str = Field(max_length=20, index=True)
    strategy_type: str | None = Field(default=None, max_length=50)
    setup_family: str | None = Field(default=None, max_length=50)
    # setup_family: earnings_play | iv_crush | trend_continuation | mean_reversion | etc.

    # ── Pre-trade ────────────────────────────────────────────────────────────
    thesis: str | None = None           # why entering this trade
    planned_structure: str | None = None  # what structure, strikes, expiry planned
    planned_entry_price: float | None = None
    planned_size: float | None = None   # $ or lots
    planned_max_loss: float | None = None
    planned_profit_target: float | None = None

    # ── Execution ─────────────────────────────────────────────────────────────
    actual_entry_price: float | None = None
    actual_size: float | None = None
    slippage: float | None = None
    execution_notes: str | None = None

    # ── Outcome ──────────────────────────────────────────────────────────────
    outcome: str | None = Field(default=None, max_length=20)
    # win | loss | scratch | open | expired
    pnl_usd: float | None = None
    pnl_pct: float | None = None
    hold_duration_days: int | None = None

    # ── Reflection ───────────────────────────────────────────────────────────
    user_notes: str | None = None       # free-form trader notes
    lessons_learned: str | None = None
    what_went_right: str | None = None
    what_went_wrong: str | None = None
    would_take_again: bool | None = None

    # ── AI Review ────────────────────────────────────────────────────────────
    ai_review: str | None = None        # LLM-generated review text
    ai_review_json: dict[str, Any] | None = Field(default=None, sa_column=Column(JSON))
    # Schema: {strengths, weaknesses, pattern_match, suggestions, score}
    ai_reviewed_at: datetime | None = None

    # ── Classification ───────────────────────────────────────────────────────
    tags: list[str] | None = Field(default=None, sa_column=Column(JSON))
    emotion_tag: str | None = Field(default=None, max_length=30)
    # calm | confident | anxious | fomo | revenge | overconfident

    # ── Timestamps ───────────────────────────────────────────────────────────
    entry_date: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc), index=True
    )
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class JournalTag(SQLModel, table=True):
    """User-defined tags for filtering and pattern analysis."""

    __tablename__ = "journal_tags"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)
    name: str = Field(max_length=50)
    color: str = Field(default="#6366f1", max_length=20)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
