from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from sqlmodel import select

from app.core.deps import CurrentUser, DBSession
from app.models.watchlist import Watchlist, WatchlistSymbol

router = APIRouter(prefix="/watchlists", tags=["watchlists"])


class WatchlistIn(BaseModel):
    name: str
    description: str | None = None
    is_default: bool = False


class WatchlistOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None
    is_default: bool
    symbols: list[str]
    created_at: datetime
    model_config = {"from_attributes": True}


class AddSymbolRequest(BaseModel):
    symbol: str
    notes: str | None = None


@router.get("/", response_model=list[WatchlistOut])
def list_watchlists(current_user: CurrentUser, db: DBSession) -> list[WatchlistOut]:
    watchlists = db.exec(
        select(Watchlist).where(Watchlist.user_id == current_user.id)
    ).all()

    result = []
    for wl in watchlists:
        symbols = db.exec(
            select(WatchlistSymbol).where(WatchlistSymbol.watchlist_id == wl.id)
        ).all()
        out = WatchlistOut(
            id=wl.id,
            name=wl.name,
            description=wl.description,
            is_default=wl.is_default,
            symbols=[s.symbol for s in symbols],
            created_at=wl.created_at,
        )
        result.append(out)
    return result


@router.post("/", response_model=WatchlistOut, status_code=status.HTTP_201_CREATED)
def create_watchlist(
    payload: WatchlistIn,
    current_user: CurrentUser,
    db: DBSession,
) -> WatchlistOut:
    wl = Watchlist(
        user_id=current_user.id,
        name=payload.name,
        description=payload.description,
        is_default=payload.is_default,
    )
    db.add(wl)
    db.commit()
    db.refresh(wl)
    return WatchlistOut(
        id=wl.id, name=wl.name, description=wl.description,
        is_default=wl.is_default, symbols=[], created_at=wl.created_at,
    )


@router.delete("/{watchlist_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_watchlist(
    watchlist_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
) -> None:
    wl = db.get(Watchlist, watchlist_id)
    if wl is None or wl.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Watchlist not found")
    db.delete(wl)
    db.commit()


@router.post("/{watchlist_id}/symbols", status_code=status.HTTP_201_CREATED)
def add_symbol(
    watchlist_id: uuid.UUID,
    payload: AddSymbolRequest,
    current_user: CurrentUser,
    db: DBSession,
) -> dict:
    wl = db.get(Watchlist, watchlist_id)
    if wl is None or wl.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Watchlist not found")

    symbol = payload.symbol.upper()
    existing = db.exec(
        select(WatchlistSymbol)
        .where(WatchlistSymbol.watchlist_id == watchlist_id)
        .where(WatchlistSymbol.symbol == symbol)
    ).first()
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, f"{symbol} already in watchlist")

    ws = WatchlistSymbol(
        watchlist_id=watchlist_id,
        symbol=symbol,
        notes=payload.notes,
    )
    db.add(ws)
    db.commit()
    return {"symbol": symbol, "added": True}


@router.delete("/{watchlist_id}/symbols/{symbol}", status_code=status.HTTP_204_NO_CONTENT)
def remove_symbol(
    watchlist_id: uuid.UUID,
    symbol: str,
    current_user: CurrentUser,
    db: DBSession,
) -> None:
    wl = db.get(Watchlist, watchlist_id)
    if wl is None or wl.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Watchlist not found")

    ws = db.exec(
        select(WatchlistSymbol)
        .where(WatchlistSymbol.watchlist_id == watchlist_id)
        .where(WatchlistSymbol.symbol == symbol.upper())
    ).first()
    if ws:
        db.delete(ws)
        db.commit()
