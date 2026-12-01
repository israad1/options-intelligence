from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class OrderLeg(BaseModel):
    contract: str # e.g. AAPL240419C00150000
    action: str # "BUY" or "SELL"
    ratio: int = 1

class ExecutionRequest(BaseModel):
    symbol: str
    strategy_type: str
    order_type: str = Field(..., description="LMT or MKT")
    limit_price: Optional[float] = None
    quantity: int = Field(default=1, ge=1)
    legs: List[OrderLeg]
    broker: str = "paper" # "paper", "ibkr", "tastytrade"

class ExecutionResponse(BaseModel):
    order_id: str
    status: str
    filled_qty: int
    avg_fill_price: Optional[float] = None
    timestamp: datetime
    message: str
