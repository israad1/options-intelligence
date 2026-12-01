"""
Market Data Provider Interface
================================
Pluggable adapter pattern. MockProvider for dev/paper trading.
Real providers (Alpaca, Polygon, Tradier) implement the same interface.
"""

from __future__ import annotations

import random
import math
from abc import ABC, abstractmethod
from datetime import datetime, timezone, timedelta
from typing import Any

from app.core.config import settings


class MarketDataProvider(ABC):
    @abstractmethod
    async def get_snapshot(self, symbol: str) -> dict[str, Any]:
        """Return MarketSnapshot-compatible dict."""
        ...

    @abstractmethod
    async def get_options_chain(self, symbol: str, expiry_days: int = 45) -> dict[str, Any]:
        """Return options chain data."""
        ...


class MockMarketDataProvider(MarketDataProvider):
    """
    Deterministic mock provider for development and testing.
    Seeds data from symbol string so results are stable across calls.
    """

    _BASE_PRICES = {
        "AAPL": 195.0, "TSLA": 175.0, "NVDA": 870.0, "SPY": 510.0,
        "QQQ": 445.0, "AMZN": 185.0, "META": 480.0, "MSFT": 415.0,
        "GOOGL": 175.0, "AMD": 155.0,
    }

    _SECTORS = {
        "AAPL": "Technology", "TSLA": "Automotive", "NVDA": "Technology",
        "SPY": "ETF", "QQQ": "ETF", "AMZN": "Consumer Discretionary",
        "META": "Technology", "MSFT": "Technology", "GOOGL": "Technology",
        "AMD": "Technology",
    }

    def _seed(self, symbol: str) -> random.Random:
        seed = sum(ord(c) * (i + 1) for i, c in enumerate(symbol))
        return random.Random(seed + int(datetime.now(timezone.utc).timestamp() // 3600))

    async def get_snapshot(self, symbol: str) -> dict[str, Any]:
        rng = self._seed(symbol)
        base_price = self._BASE_PRICES.get(symbol, 100.0 + rng.uniform(-20, 80))
        price = round(base_price * (1 + rng.uniform(-0.05, 0.05)), 2)

        iv_rank = round(rng.uniform(20, 90), 1)
        iv_current = round(rng.uniform(0.15, 0.70), 4)
        hv_20d = round(rng.uniform(0.12, 0.55), 4)
        hv_60d = round(hv_20d * rng.uniform(0.8, 1.2), 4)
        beta = round(rng.uniform(0.5, 2.2), 2)

        days_to_earnings = rng.choice([None, 3, 8, 15, 22, 45, 67])

        em_1m_pct = round(iv_current * math.sqrt(30 / 365) * 100, 2)

        rsi = round(rng.uniform(25, 75), 1)
        ema_20 = round(price * rng.uniform(0.97, 1.03), 2)
        ema_50 = round(price * rng.uniform(0.94, 1.06), 2)
        macd_hist = round(rng.uniform(-2, 2), 3)

        return {
            "symbol": symbol,
            "price": price,
            "prev_close": round(price * rng.uniform(0.98, 1.02), 2),
            "open_price": round(price * rng.uniform(0.99, 1.01), 2),
            "volume": rng.randint(1_000_000, 50_000_000),
            "avg_volume_20d": rng.randint(5_000_000, 30_000_000),
            "iv_rank": iv_rank,
            "iv_percentile": round(iv_rank + rng.uniform(-5, 5), 1),
            "iv_current": iv_current,
            "hv_20d": hv_20d,
            "hv_60d": hv_60d,
            "iv_hv_ratio": round(iv_current / hv_20d, 3) if hv_20d else None,
            "expected_move_1m": round(price * em_1m_pct / 100, 2),
            "expected_move_pct_1m": em_1m_pct,
            "expected_move_pct_1w": round(em_1m_pct / math.sqrt(4), 2),
            "beta": beta,
            "sector": self._SECTORS.get(symbol, "Unknown"),
            "days_to_earnings": days_to_earnings,
            "has_dividend": rng.random() < 0.3,
            "days_to_dividend": rng.randint(5, 90) if rng.random() < 0.3 else None,
            "technicals": {
                "rsi_14": rsi,
                "ema_20": ema_20,
                "ema_50": ema_50,
                "macd_histogram": macd_hist,
                "price": price,
            },
            "source": "mock",
        }

    async def get_options_chain(self, symbol: str, expiry_days: int = 45) -> dict[str, Any]:
        rng = self._seed(symbol)
        snapshot = await self.get_snapshot(symbol)
        price = snapshot["price"]
        iv = snapshot["iv_current"]

        strikes = [round(price * (1 + i * 0.025), 0) for i in range(-8, 9)]
        expiry = datetime.now(timezone.utc) + timedelta(days=expiry_days)

        contracts = []
        for strike in strikes:
            for opt_type in ("call", "put"):
                d = strike - price
                moneyness = d / price

                if opt_type == "call":
                    intrinsic = max(0, price - strike)
                    delta = round(max(0.01, min(0.99, 0.5 - moneyness * 2)), 3)
                else:
                    intrinsic = max(0, strike - price)
                    delta = round(max(-0.99, min(-0.01, -0.5 - moneyness * 2)), 3)

                mid = round(max(0.05, intrinsic + iv * price * math.sqrt(expiry_days / 365) * 0.4), 2)
                spread = round(mid * rng.uniform(0.03, 0.08), 2)

                contracts.append({
                    "symbol": symbol,
                    "option_type": opt_type,
                    "strike": strike,
                    "expiration_date": expiry.isoformat(),
                    "days_to_expiry": expiry_days,
                    "bid": round(mid - spread / 2, 2),
                    "ask": round(mid + spread / 2, 2),
                    "mid": mid,
                    "volume": rng.randint(10, 2000),
                    "open_interest": rng.randint(100, 10000),
                    "implied_volatility": round(iv * rng.uniform(0.9, 1.15), 4),
                    "delta": delta,
                    "gamma": round(rng.uniform(0.005, 0.05), 4),
                    "theta": round(-rng.uniform(0.02, 0.15), 4),
                    "vega": round(rng.uniform(0.05, 0.3), 4),
                    "bid_ask_spread_pct": round(spread / mid * 100, 2) if mid > 0 else 5.0,
                    "intrinsic_value": round(intrinsic, 2),
                    "extrinsic_value": round(max(0, mid - intrinsic), 2),
                })

        return {
            "symbol": symbol,
            "expiration_date": expiry.isoformat(),
            "days_to_expiry": expiry_days,
            "atm_iv": snapshot["iv_current"],
            "put_call_ratio": round(rng.uniform(0.6, 1.5), 2),
            "contracts": contracts,
        }


def get_market_data_provider() -> MarketDataProvider:
    provider = settings.MARKET_DATA_PROVIDER.lower()
    if provider == "mock":
        return MockMarketDataProvider()
    # Future: elif provider == "alpaca": return AlpacaProvider()
    # Future: elif provider == "polygon": return PolygonProvider()
    raise ValueError(f"Unknown market data provider: {provider}")
