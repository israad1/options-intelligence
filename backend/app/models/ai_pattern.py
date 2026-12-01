import uuid
from datetime import datetime
from typing import Any
from sqlmodel import SQLModel, Field, Column
from sqlalchemy import JSON


class AIPatternSummary(SQLModel, table=True):
    __tablename__ = "ai_pattern_summary"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", unique=True, index=True)
    # One row per user, upserted
    entries_analyzed: int = Field(default=0)
    pattern_text: str | None = Field(default=None)  # Full LLM narrative
    patterns_json: dict = Field(default_factory=dict, sa_column=Column(JSON, server_default="{}"))
    # patterns_json shape:
    # {
    #   "strengths": ["..."],
    #   "weaknesses": ["..."],
    #   "best_setup": "...",
    #   "worst_setup": "...",
    #   "emotion_impact": "...",
    #   "suggested_adjustments": ["..."],
    #   "win_rate_by_emotion": {"calm": 0.72, "anxious": 0.31},
    #   "best_holding_period_days": 14,
    #   "strategy_ranking": [{"strategy": "bull_put_spread", "win_rate": 0.68}, ...]
    # }
    generated_at: datetime = Field(default_factory=datetime.utcnow)
    status: str = Field(default="idle")  # idle, generating, ready, failed
