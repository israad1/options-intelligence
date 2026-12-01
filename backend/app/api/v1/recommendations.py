from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, HTTPException, Query, status
from pydantic import BaseModel
from sqlmodel import select

from app.core.deps import CurrentUser, DBSession
from app.models.recommendation import Recommendation, RecommendationFactorScore
from app.models.market import MarketSnapshot
from app.schemas.recommendation import (
    GenerateRecommendationRequest,
    RecommendationListOut,
    RecommendationOut,
)
from app.services.market_data.provider import get_market_data_provider
from app.services.scoring.engine import score_opportunity
from app.services.explanation.engine import generate_recommendation_explanation

# NOTE: app.services.what_if_service exists at backend/app/services/what_if_service.py
from app.services.what_if_service import compute_what_if, WhatIfResult

# NOTE: app.services.similar_trades_service exists at backend/app/services/similar_trades_service.py
from app.services.similar_trades_service import find_similar_trades

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


async def _run_scoring_pipeline(
    symbol: str,
    user_id: uuid.UUID,
    account_size_usd: float,
    max_position_pct: float,
    existing_symbols: list[str],
    db: DBSession,
) -> Recommendation:
    """Full async pipeline: fetch data → score → explain → persist."""
    provider = get_market_data_provider()
    snapshot = await provider.get_snapshot(symbol)

    scoring_result = score_opportunity(
        symbol=symbol,
        snapshot=snapshot,
        existing_positions=existing_symbols,
        account_size_usd=account_size_usd,
        max_position_pct=max_position_pct,
    )

    explanation = await generate_recommendation_explanation(scoring_result, snapshot)

    rec = Recommendation(
        user_id=user_id,
        symbol=symbol,
        direction=scoring_result.direction,
        strategy_type=scoring_result.strategy_type,
        confidence_score=scoring_result.confidence_score,
        iv_score=scoring_result.iv_score,
        hv_iv_score=scoring_result.hv_iv_score,
        technical_score=scoring_result.technical_score,
        liquidity_score=scoring_result.liquidity_score,
        event_risk_score=scoring_result.event_risk_score,
        portfolio_conflict_score=scoring_result.portfolio_conflict_score,
        target_price=scoring_result.target_price,
        invalidation_price=scoring_result.invalidation_price,
        expected_move_pct=scoring_result.expected_move_pct,
        size_pct=scoring_result.size_pct,
        max_loss_usd=scoring_result.max_loss_usd,
        summary=explanation.get("summary"),
        explanation_json=explanation,
    )

    db.add(rec)
    db.flush()  # get rec.id

    # Persist factor scores for auditability
    for factor_dict in scoring_result.to_factor_dicts():
        factor = RecommendationFactorScore(
            recommendation_id=rec.id,
            **factor_dict,
        )
        db.add(factor)

    db.commit()
    db.refresh(rec)
    return rec


@router.get("/feed", response_model=RecommendationListOut)
async def get_feed(
    current_user: CurrentUser,
    db: DBSession,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    min_confidence: Annotated[float | None, Query(ge=0, le=100)] = None,
    direction: str | None = None,
    symbol: str | None = None,
) -> RecommendationListOut:
    query = select(Recommendation).where(Recommendation.user_id == current_user.id)

    if min_confidence is not None:
        query = query.where(Recommendation.confidence_score >= min_confidence)
    if direction:
        query = query.where(Recommendation.direction == direction)
    if symbol:
        query = query.where(Recommendation.symbol == symbol.upper())

    query = query.order_by(Recommendation.created_at.desc())  # type: ignore[arg-type]

    total = len(db.exec(query).all())
    items = db.exec(query.offset((page - 1) * page_size).limit(page_size)).all()

    # Attach factor scores
    result_items = []
    for rec in items:
        factors = db.exec(
            select(RecommendationFactorScore).where(
                RecommendationFactorScore.recommendation_id == rec.id
            )
        ).all()
        rec_out = RecommendationOut.model_validate(rec)
        rec_out.factor_scores = [f for f in factors]  # type: ignore[assignment]
        result_items.append(rec_out)

    return RecommendationListOut(
        items=result_items, total=total, page=page, page_size=page_size
    )


@router.post("/generate", response_model=RecommendationOut, status_code=status.HTTP_201_CREATED)
async def generate_recommendation(
    payload: GenerateRecommendationRequest,
    current_user: CurrentUser,
    db: DBSession,
) -> RecommendationOut:
    symbol = payload.symbol.upper()

    # Check for recent non-stale recommendation
    if not payload.force_refresh:
        recent = db.exec(
            select(Recommendation)
            .where(Recommendation.user_id == current_user.id)
            .where(Recommendation.symbol == symbol)
            .where(Recommendation.status == "active")
            .order_by(Recommendation.created_at.desc())  # type: ignore[arg-type]
            .limit(1)
        ).first()

        if recent:
            age_minutes = (
                datetime.now(timezone.utc) - recent.created_at.replace(tzinfo=timezone.utc)
                if recent.created_at.tzinfo is None
                else datetime.now(timezone.utc) - recent.created_at
            ).total_seconds() / 60
            if age_minutes < 15:
                factors = db.exec(
                    select(RecommendationFactorScore).where(
                        RecommendationFactorScore.recommendation_id == recent.id
                    )
                ).all()
                out = RecommendationOut.model_validate(recent)
                out.factor_scores = list(factors)  # type: ignore[assignment]
                return out

    # Get existing positions for portfolio conflict scoring
    from app.models.portfolio import Position
    open_positions = db.exec(
        select(Position)
        .where(Position.user_id == current_user.id)
        .where(Position.status == "open")
    ).all()
    existing_symbols = [p.symbol for p in open_positions]

    account_size = current_user.account_size_usd or 100_000.0
    max_pos_pct = current_user.max_position_pct or 5.0

    rec = await _run_scoring_pipeline(
        symbol=symbol,
        user_id=current_user.id,
        account_size_usd=account_size,
        max_position_pct=max_pos_pct,
        existing_symbols=existing_symbols,
        db=db,
    )

    factors = db.exec(
        select(RecommendationFactorScore).where(
            RecommendationFactorScore.recommendation_id == rec.id
        )
    ).all()

    out = RecommendationOut.model_validate(rec)
    out.factor_scores = list(factors)  # type: ignore[assignment]
    return out


@router.get("/{recommendation_id}", response_model=RecommendationOut)
def get_recommendation(
    recommendation_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
) -> RecommendationOut:
    rec = db.get(Recommendation, recommendation_id)
    if rec is None or rec.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recommendation not found")

    factors = db.exec(
        select(RecommendationFactorScore).where(
            RecommendationFactorScore.recommendation_id == rec.id
        )
    ).all()

    out = RecommendationOut.model_validate(rec)
    out.factor_scores = list(factors)  # type: ignore[assignment]
    return out


@router.patch("/{recommendation_id}/dismiss", response_model=RecommendationOut)
def dismiss_recommendation(
    recommendation_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
) -> RecommendationOut:
    rec = db.get(Recommendation, recommendation_id)
    if rec is None or rec.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recommendation not found")

    rec.status = "dismissed"
    rec.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(rec)

    out = RecommendationOut.model_validate(rec)
    out.factor_scores = []
    return out


# ── Phase 2: What-If & Similar Trades ───────────────────────────────────────


class WhatIfResponse(BaseModel):
    baseline_confidence: float
    what_if_confidence: float
    confidence_delta: float
    adjusted_price: float
    adjusted_iv: float
    adjusted_iv_rank: float
    dte_days: int
    factor_scores: dict[str, float]
    baseline_factor_scores: dict[str, float]
    factor_deltas: dict[str, float]
    adjusted_max_loss: float | None
    adjusted_max_gain: float | None


class SimilarTradeItem(BaseModel):
    entry_id: str
    symbol: str
    strategy_type: str | None
    outcome: str | None
    pnl_usd: float | None
    pnl_pct: float | None
    similarity_score: float
    similarity_reasons: list[str]
    entry_date: str
    hold_duration_days: int | None
    thesis: str | None


@router.get("/{recommendation_id}/what-if", response_model=WhatIfResponse)
def get_what_if(
    recommendation_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
    price_change_pct: float = Query(0.0, ge=-0.5, le=0.5, description="Price change fraction, e.g. -0.1 = -10%"),
    iv_change_pct: float = Query(0.0, ge=-0.9, le=2.0, description="IV change fraction, e.g. 0.2 = +20%"),
    dte_days: int = Query(30, ge=1, le=365, description="Days to expiration"),
) -> WhatIfResponse:
    """
    Recalculate recommendation scores with adjusted market inputs.
    Purely computational — no DB write, no LLM.
    """
    rec = db.exec(
        select(Recommendation)
        .where(Recommendation.id == recommendation_id)
        .where(Recommendation.user_id == current_user.id)
    ).first()
    if not rec:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recommendation not found")

    snapshot = db.exec(
        select(MarketSnapshot)
        .where(MarketSnapshot.symbol == rec.symbol)
        .order_by(MarketSnapshot.created_at.desc())  # type: ignore[arg-type]
    ).first()

    result = compute_what_if(rec, snapshot, price_change_pct, iv_change_pct, dte_days)

    return WhatIfResponse(
        baseline_confidence=result.baseline_confidence,
        what_if_confidence=result.what_if_confidence,
        confidence_delta=result.confidence_delta,
        adjusted_price=result.adjusted_price,
        adjusted_iv=result.adjusted_iv,
        adjusted_iv_rank=result.adjusted_iv_rank,
        dte_days=result.dte_days,
        factor_scores=result.factor_scores,
        baseline_factor_scores=result.baseline_factor_scores,
        factor_deltas=result.factor_deltas,
        adjusted_max_loss=result.adjusted_max_loss,
        adjusted_max_gain=result.adjusted_max_gain,
    )


@router.get("/{recommendation_id}/similar-trades", response_model=list[SimilarTradeItem])
def get_similar_trades(
    recommendation_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
    limit: int = Query(5, ge=1, le=10),
) -> list[SimilarTradeItem]:
    """
    Find similar past trades from journal for this recommendation.
    Matches by symbol, strategy type, direction, sector.
    """
    rec = db.exec(
        select(Recommendation)
        .where(Recommendation.id == recommendation_id)
        .where(Recommendation.user_id == current_user.id)
    ).first()
    if not rec:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recommendation not found")

    snapshot = db.exec(
        select(MarketSnapshot).where(MarketSnapshot.symbol == rec.symbol)
    ).first()
    sector = snapshot.sector if snapshot else None

    results = find_similar_trades(
        recommendation_symbol=rec.symbol,
        recommendation_strategy=rec.strategy_type,
        recommendation_direction=rec.direction,
        recommendation_sector=sector,
        user_id=current_user.id,
        db=db,
        limit=limit,
    )

    return [
        SimilarTradeItem(
            entry_id=r.entry_id,
            symbol=r.symbol,
            strategy_type=r.strategy_type,
            outcome=r.outcome,
            pnl_usd=r.pnl_usd,
            pnl_pct=r.pnl_pct,
            similarity_score=r.similarity_score,
            similarity_reasons=r.similarity_reasons,
            entry_date=r.entry_date,
            hold_duration_days=r.hold_duration_days,
            thesis=r.thesis,
        )
        for r in results
    ]
