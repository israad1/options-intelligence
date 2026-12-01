from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


class Watchlist(SQLModel, table=True):
    __tablename__ = "watchlists"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)
    name: str = Field(max_length=100)
    description: str | None = Field(default=None)
    is_default: bool = Field(default=False)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class WatchlistSymbol(SQLModel, table=True):
    __tablename__ = "watchlist_symbols"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    watchlist_id: uuid.UUID = Field(foreign_key="watchlists.id", index=True)
    symbol: str = Field(max_length=20, index=True)
    notes: str | None = Field(default=None)
    added_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
