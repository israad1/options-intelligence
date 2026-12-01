"""
Correlation warning service.
Detects when open positions are highly correlated by sector, delta direction, or symbol beta.
"""
from __future__ import annotations
from dataclasses import dataclass
from typing import Any
from sqlmodel import Session, select
from app.models.portfolio import Position
import uuid

@dataclass
class CorrelationWarning:
    warning_type: str  # "sector_concentration", "delta_direction", "symbol_pair", "vega_cluster"
    severity: str  # "low", "medium", "high"
    symbols: list[str]
    message: str
    detail: str
    metric_value: float
    suggested_action: str

def compute_correlation_warnings(
    positions: list[Any],  # Position instances
    new_symbol: str | None = None,
    new_sector: str | None = None,
    new_delta: float | None = None,
) -> list[CorrelationWarning]:
    """
    Analyze existing positions for correlation risks.
    Optionally include a hypothetical new position to warn before entry.
    """
    warnings: list[CorrelationWarning] = []
    if not positions:
        return warnings

    # Filter to open positions with leg data
    open_positions = [p for p in positions if p.status == "open" and p.legs]

    # 1. Sector concentration warning
    sector_map: dict[str, list[str]] = {}
    for pos in open_positions:
        sector = getattr(pos, 'sector', None) or "Unknown"
        if sector not in sector_map:
            sector_map[sector] = []
        sector_map[sector].append(pos.symbol)
    if new_symbol and new_sector:
        sector_map.setdefault(new_sector, []).append(f"{new_symbol} (new)")

    total_positions = sum(len(v) for v in sector_map.values())
    for sector, syms in sector_map.items():
        if sector == "Unknown":
            continue
        concentration = len(syms) / total_positions
        if concentration >= 0.5 and len(syms) >= 2:
            warnings.append(CorrelationWarning(
                warning_type="sector_concentration",
                severity="high" if concentration >= 0.7 else "medium",
                symbols=syms,
                message=f"{sector} sector: {len(syms)} of {total_positions} positions ({concentration:.0%})",
                detail=f"High sector concentration increases systemic risk. A sector-wide event affects all {len(syms)} positions simultaneously.",
                metric_value=round(concentration, 3),
                suggested_action=f"Consider hedging {sector} exposure or diversifying into a different sector.",
            ))

    # 2. Delta direction cluster
    positive_delta_syms = [p.symbol for p in open_positions if (p.delta or 0) > 0.1]
    negative_delta_syms = [p.symbol for p in open_positions if (p.delta or 0) < -0.1]
    if new_delta is not None and new_symbol:
        if new_delta > 0.1:
            positive_delta_syms.append(f"{new_symbol} (new)")
        elif new_delta < -0.1:
            negative_delta_syms.append(f"{new_symbol} (new)")

    total_delta_positions = len(positive_delta_syms) + len(negative_delta_syms)
    if total_delta_positions >= 3:
        if len(positive_delta_syms) / total_delta_positions >= 0.75:
            warnings.append(CorrelationWarning(
                warning_type="delta_direction",
                severity="medium",
                symbols=positive_delta_syms,
                message=f"Portfolio is heavily net long-delta across {len(positive_delta_syms)} positions",
                detail="A broad market selloff will hurt multiple positions simultaneously.",
                metric_value=len(positive_delta_syms) / total_delta_positions,
                suggested_action="Consider adding a bearish position or SPY put hedge to balance delta exposure.",
            ))
        elif len(negative_delta_syms) / total_delta_positions >= 0.75:
            warnings.append(CorrelationWarning(
                warning_type="delta_direction",
                severity="medium",
                symbols=negative_delta_syms,
                message=f"Portfolio is heavily net short-delta across {len(negative_delta_syms)} positions",
                detail="A broad market rally will hurt multiple positions simultaneously.",
                metric_value=len(negative_delta_syms) / total_delta_positions,
                suggested_action="Consider adding a bullish position or reducing short-delta exposure.",
            ))

    # 3. Vega cluster (all positions short vega = IV spike risk)
    short_vega = [p.symbol for p in open_positions if (p.vega or 0) < -0.05]
    if len(short_vega) >= 3:
        warnings.append(CorrelationWarning(
            warning_type="vega_cluster",
            severity="medium",
            symbols=short_vega,
            message=f"{len(short_vega)} positions are short vega",
            detail="An IV spike (e.g., from a VIX event) will simultaneously hurt all short-vega positions.",
            metric_value=float(len(short_vega)),
            suggested_action="Consider a long VIX call or long straddle to hedge IV spike risk.",
        ))

    return warnings
