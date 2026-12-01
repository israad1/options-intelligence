import uuid
from datetime import datetime
from typing import Any
from sqlmodel import SQLModel, Field, Column
from sqlalchemy import JSON


class ScoreWeightProfile(SQLModel, table=True):
    __tablename__ = "score_weight_profile"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)
    name: str = Field(max_length=50)
    is_default: bool = Field(default=False)
    weights: dict = Field(sa_column=Column(JSON, nullable=False))
    # weights keys: iv_score, hv_iv_score, technical_score, liquidity_score, event_risk_score, portfolio_conflict_score
    # weights values: floats that sum to 1.0
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)
