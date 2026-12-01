from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import date, datetime

class SimulatorRequest(BaseModel):
    symbol: str = Field(..., example="AAPL")
    strategy_type: str = Field(..., min_length=2)
    start_date: date
    end_date: date
    initial_capital: float = Field(default=10000.0, ge=100.0)
    
class SimulatedTrade(BaseModel):
    id: str
    symbol: str
    strategy: str
    direction: str
    entry_date: datetime
    exit_date: Optional[datetime] = None
    entry_price: float
    exit_price: Optional[float] = None
    size: float
    pnl: float
    pnl_pct: float
    status: str # "open" or "closed"

class EquitySnapshot(BaseModel):
    timestamp: datetime
    equity: float

class SimulatorMetrics(BaseModel):
    total_trades: int
    win_rate: float
    total_pnl: float
    max_drawdown: float
    sharpe_ratio: float

class SimulatorResult(BaseModel):
    request: SimulatorRequest
    metrics: SimulatorMetrics
    equity_curve: List[EquitySnapshot]
    trades: List[SimulatedTrade]
