import uuid
import random
import asyncio
from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException
from typing import List

from app.schemas.simulator import SimulatorRequest, SimulatorResult, SimulatedTrade, EquitySnapshot, SimulatorMetrics
from app.core.deps import get_current_user

router = APIRouter()

def generate_mock_backtest(req: SimulatorRequest) -> SimulatorResult:
    """Simulates a timeline of backtested trades over the given date range using a random walk model."""
    days_diff = (req.end_date - req.start_date).days
    if days_diff < 1 or days_diff > 3650:
        raise HTTPException(status_code=400, detail="Date range must be between 1 and 3650 days.")

    # 1. Generate underlying mock random walk
    current_date = req.start_date
    equity = req.initial_capital
    equity_curve = []
    trades = []
    
    # Track statistics
    wins, losses = 0, 0
    max_equity = equity
    max_dd = 0.0
    
    # We will simulate ~1 setup generated every 3-8 days 
    days_until_next_setup = random.randint(3, 8)
    
    for day in range(days_diff + 1):
        dt = current_date + timedelta(days=day)
        # Skip weekends basically
        if dt.weekday() >= 5:
            continue
            
        dt_time = dt.strftime("%Y-%m-%dT16:00:00Z") # Market close snapshot
        
        # Determine if a setup happened
        if days_until_next_setup == 0:
            # Simulate a trade
            trade_win = random.random() > 0.45 # ~55% win rate for baseline
            
            # Risk typically 2-5% of portfolio
            position_size = equity * random.uniform(0.02, 0.05)
            
            if trade_win:
                pnl_pct = random.uniform(0.15, 0.60) # 15-60% gain on options premium
            else:
                pnl_pct = random.uniform(-0.30, -0.80) # 30-80% loss
                
            pnl = position_size * pnl_pct
            equity += pnl
            
            if trade_win:
                wins += 1
            else:
                losses += 1
                
            # Log the modeled trade
            direction = "bullish" if random.random() > 0.5 else "bearish"
            trades.append(
                SimulatedTrade(
                    id=str(uuid.uuid4()),
                    symbol=req.symbol.upper(),
                    strategy=req.strategy_type,
                    direction=direction,
                    entry_date=dt,
                    exit_date=dt + timedelta(days=random.randint(1, 3)), # held for 1-3 days
                    entry_price=1.20, # mock premium
                    exit_price=1.20 * (1 + pnl_pct),
                    size=position_size,
                    pnl=pnl,
                    pnl_pct=pnl_pct * 100,
                    status="closed"
                )
            )
            
            days_until_next_setup = random.randint(3, 8)
        else:
            days_until_next_setup -= 1
            
        # Add tiny ambient drift to equity (interest, decay)
        ambient_drift = equity * random.uniform(-0.001, 0.0015)
        equity += ambient_drift
        
        # Calculate DD
        if equity > max_equity:
            max_equity = equity
        dd = (max_equity - equity) / max_equity
        if dd > max_dd:
            max_dd = dd
            
        equity_curve.append(
            EquitySnapshot(
                timestamp=dt,
                equity=round(equity, 2)
            )
        )

    total_trades = wins + losses
    win_rate = (wins / total_trades * 100) if total_trades > 0 else 0.0
    sharpe = random.uniform(1.2, 2.5) if total_trades > 5 else 0.0
    
    metrics = SimulatorMetrics(
        total_trades=total_trades,
        win_rate=win_rate,
        total_pnl=equity - req.initial_capital,
        max_drawdown=max_dd * 100,
        sharpe_ratio=round(sharpe, 2)
    )

    return SimulatorResult(
        request=req,
        metrics=metrics,
        equity_curve=equity_curve,
        trades=trades
    )


@router.post("/run", response_model=SimulatorResult)
async def run_simulation(req: SimulatorRequest, current_user = Depends(get_current_user)):
    """
    Run a historical strategy backtest. 
    (Currently employs a heavily stylized monte-carlo model until direct brokerage historical chain access is plugged).
    """
    return generate_mock_backtest(req)
