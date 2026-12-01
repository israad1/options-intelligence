from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel
from sqlmodel import select

from app.core.deps import CurrentUser, DBSession
from app.models.portfolio import Position
from app.schemas.portfolio import (
    GreeksBySymbol,
    PortfolioSummaryOut,
    PositionIn,
    PositionOut,
    RiskFlag,
    ScenarioResult,
)
from app.services.risk.portfolio_risk import compute_portfolio_risk

# NOTE: app.services.correlation_service must be created by the services agent.
# Expected interface:
#   compute_correlation_warnings(positions, new_symbol, new_sector, new_delta) -> list[CorrelationWarning]
#   CorrelationWarning: dataclass with fields matching CorrelationWarningResponse
from app.services.correlation_service import compute_correlation_warnings, CorrelationWarning

# NOTE: app.services.hedge_service must be created by the services agent.
# Expected interface:
#   suggest_hedges(total_delta, total_gamma, total_theta, total_vega, total_value,
#                  positions_count, account_size_usd) -> list[HedgeSuggestion]
#   HedgeSuggestion: dataclass with fields matching HedgeSuggestionResponse
from app.services.hedge_service import suggest_hedges, HedgeSuggestion

router = APIRouter(prefix="/portfolio", tags=["portfolio"])


def _position_to_dict(p: Position) -> dict:
    return {
        "symbol": p.symbol,
        "delta": p.delta,
        "gamma": p.gamma,
        "theta": p.theta,
        "vega": p.vega,
        "entry_cost_basis": p.entry_cost_basis,
        "current_value": p.current_value,
        "unrealized_pnl": p.unrealized_pnl,
        "max_loss": p.max_loss,
        "expiry_date": p.expiry_date,
        "status": p.status,
    }


@router.get("/summary", response_model=PortfolioSummaryOut)
def get_portfolio_summary(current_user: CurrentUser, db: DBSession) -> PortfolioSummaryOut:
    positions = db.exec(
        select(Position)
        .where(Position.user_id == current_user.id)
        .where(Position.status == "open")
    ).all()

    position_dicts = [_position_to_dict(p) for p in positions]
    account_size = current_user.account_size_usd or 100_000.0

    report = compute_portfolio_risk(position_dicts, account_size)

    return PortfolioSummaryOut(
        total_delta=report.greeks.delta,
        total_gamma=report.greeks.gamma,
        total_theta=report.greeks.theta,
        total_vega=report.greeks.vega,
        total_value=report.total_value,
        total_unrealized_pnl=report.total_unrealized_pnl,
        total_unrealized_pnl_pct=report.total_unrealized_pnl_pct,
        max_loss_estimate=report.max_loss_estimate,
        portfolio_beta=report.portfolio_beta,
        concentration_score=report.concentration_score,
        greeks_by_symbol=[
            GreeksBySymbol(
                symbol=g.symbol,
                sector=g.sector,
                delta=g.delta,
                gamma=g.gamma,
                theta=g.theta,
                vega=g.vega,
                weight_pct=g.weight_pct,
            )
            for g in report.greeks_by_symbol
        ],
        risk_flags=[
            RiskFlag(
                flag_type=f.flag_type,
                severity=f.severity,
                symbol=f.symbol,
                message=f.message,
                suggested_action=f.suggested_action,
            )
            for f in report.risk_flags
        ],
        scenarios=[
            ScenarioResult(
                scenario_name=s.scenario_name,
                price_change_pct=s.price_change_pct,
                iv_change_pct=s.iv_change_pct,
                estimated_pnl=s.estimated_pnl,
                estimated_pnl_pct=s.estimated_pnl_pct,
            )
            for s in report.scenarios
        ],
        expirations_this_week=report.expirations_this_week,
        expirations_next_week=report.expirations_next_week,
        positions_count=report.positions_count,
    )


@router.get("/positions", response_model=list[PositionOut])
def get_positions(
    current_user: CurrentUser,
    db: DBSession,
    status_filter: str = "open",
) -> list[Position]:
    query = select(Position).where(Position.user_id == current_user.id)
    if status_filter != "all":
        query = query.where(Position.status == status_filter)
    return list(db.exec(query.order_by(Position.opened_at.desc())).all())  # type: ignore[arg-type]


@router.post("/positions", response_model=PositionOut, status_code=status.HTTP_201_CREATED)
def create_position(
    payload: PositionIn,
    current_user: CurrentUser,
    db: DBSession,
) -> Position:
    # Compute aggregate greeks from legs (simplified — real impl would use Black-Scholes)
    total_delta = sum(
        (leg.quantity if leg.direction == "long" else -leg.quantity) * 0.5
        for leg in payload.legs
    )

    # Extract earliest expiry from legs
    expiry = None
    if payload.legs:
        from datetime import datetime
        expiry_dates = []
        for leg in payload.legs:
            try:
                expiry_dates.append(datetime.fromisoformat(leg.expiry))
            except Exception:
                pass
        if expiry_dates:
            expiry = min(expiry_dates)

    legs_data = [leg.model_dump() for leg in payload.legs]
    total_cost = sum(
        leg.entry_price * abs(leg.quantity) * 100  # options multiplier
        * (1 if leg.direction == "long" else -1)
        for leg in payload.legs
    )

    position = Position(
        user_id=current_user.id,
        symbol=payload.symbol.upper(),
        is_paper=payload.is_paper,
        legs=legs_data,
        recommendation_id=payload.recommendation_id,
        delta=round(total_delta, 4),
        entry_cost_basis=round(total_cost, 2),
        current_value=round(total_cost, 2),
        unrealized_pnl=0.0,
        unrealized_pnl_pct=0.0,
        expiry_date=expiry,
    )

    db.add(position)
    db.commit()
    db.refresh(position)
    return position


@router.get("/positions/{position_id}", response_model=PositionOut)
def get_position(
    position_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
) -> Position:
    position = db.get(Position, position_id)
    if position is None or position.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Position not found")
    return position


@router.delete("/positions/{position_id}", status_code=status.HTTP_204_NO_CONTENT)
def close_position(
    position_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
) -> None:
    position = db.get(Position, position_id)
    if position is None or position.user_id != current_user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Position not found")
    position.status = "closed"
    position.closed_at = datetime.now(timezone.utc)
    db.commit()


# ── Phase 2: Correlation Warnings & Hedge Suggestions ───────────────────────


class CorrelationWarningResponse(BaseModel):
    warning_type: str
    severity: str
    symbols: list[str]
    message: str
    detail: str
    metric_value: float
    suggested_action: str


class HedgeSuggestionResponse(BaseModel):
    hedge_type: str
    priority: str
    title: str
    rationale: str
    suggested_instrument: str
    suggested_strategy: str
    estimated_cost_pct: str
    size_guidance: str
    risk_reduction: str


@router.get("/correlation-warnings", response_model=list[CorrelationWarningResponse])
def get_correlation_warnings(
    current_user: CurrentUser,
    db: DBSession,
    new_symbol: str | None = Query(None, description="Optional: check warnings for a hypothetical new position"),
    new_sector: str | None = Query(None),
    new_delta: float | None = Query(None),
) -> list[CorrelationWarningResponse]:
    """
    Analyze open positions for correlation risks.
    Optionally pass new_symbol to check correlation before adding a position.
    """
    positions = db.exec(
        select(Position)
        .where(Position.user_id == current_user.id)
        .where(Position.status == "open")
    ).all()

    warnings = compute_correlation_warnings(positions, new_symbol, new_sector, new_delta)
    return [
        CorrelationWarningResponse(
            warning_type=w.warning_type,
            severity=w.severity,
            symbols=w.symbols,
            message=w.message,
            detail=w.detail,
            metric_value=w.metric_value,
            suggested_action=w.suggested_action,
        )
        for w in warnings
    ]


@router.get("/hedge-suggestions", response_model=list[HedgeSuggestionResponse])
def get_hedge_suggestions(
    current_user: CurrentUser,
    db: DBSession,
) -> list[HedgeSuggestionResponse]:
    """
    Suggest hedges based on current portfolio Greeks imbalance.
    Rule-based, instant response.
    """
    positions = db.exec(
        select(Position)
        .where(Position.user_id == current_user.id)
        .where(Position.status == "open")
    ).all()

    if not positions:
        return []

    position_dicts = [_position_to_dict(p) for p in positions]
    account_size = current_user.account_size_usd or 100_000.0
    risk = compute_portfolio_risk(position_dicts, account_size)

    suggestions = suggest_hedges(
        total_delta=risk.greeks.delta,
        total_gamma=risk.greeks.gamma,
        total_theta=risk.greeks.theta,
        total_vega=risk.greeks.vega,
        total_value=risk.total_value,
        positions_count=len(positions),
        account_size_usd=account_size,
    )
    return [
        HedgeSuggestionResponse(
            hedge_type=s.hedge_type,
            priority=s.priority,
            title=s.title,
            rationale=s.rationale,
            suggested_instrument=s.suggested_instrument,
            suggested_strategy=s.suggested_strategy,
            estimated_cost_pct=s.estimated_cost_pct,
            size_guidance=s.size_guidance,
            risk_reduction=s.risk_reduction,
        )
        for s in suggestions
    ]
