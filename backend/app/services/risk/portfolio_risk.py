"""
Portfolio Risk Engine
======================
Deterministic computation of aggregate Greeks, risk flags, scenario P&L,
and concentration metrics. Zero LLM involvement.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Any


@dataclass
class AggregateGreeks:
    delta: float = 0.0
    gamma: float = 0.0
    theta: float = 0.0
    vega: float = 0.0


@dataclass
class RiskFlag:
    flag_type: str
    severity: str  # low | medium | high | critical
    symbol: str | None
    message: str
    suggested_action: str | None


@dataclass
class ScenarioResult:
    scenario_name: str
    price_change_pct: float
    iv_change_pct: float
    estimated_pnl: float
    estimated_pnl_pct: float


@dataclass
class GreeksBySymbol:
    symbol: str
    sector: str | None
    delta: float
    gamma: float
    theta: float
    vega: float
    notional_value: float
    weight_pct: float


@dataclass
class PortfolioRiskReport:
    # Aggregate Greeks
    greeks: AggregateGreeks
    greeks_by_symbol: list[GreeksBySymbol] = field(default_factory=list)

    # P&L
    total_value: float = 0.0
    total_unrealized_pnl: float = 0.0
    total_unrealized_pnl_pct: float = 0.0

    # Risk metrics
    max_loss_estimate: float = 0.0
    portfolio_beta: float | None = None
    concentration_score: float = 0.0  # 0-100 (Herfindahl-like)

    # Flags
    risk_flags: list[RiskFlag] = field(default_factory=list)

    # Scenarios
    scenarios: list[ScenarioResult] = field(default_factory=list)

    # Expiry
    expirations_this_week: int = 0
    expirations_next_week: int = 0
    positions_count: int = 0


def _herfindahl_concentration(weights: list[float]) -> float:
    """
    Herfindahl-Hirschman Index normalized to 0-100.
    HHI = sum(weight_i^2), range [1/n, 1].
    We normalize: score = (HHI - 1/n) / (1 - 1/n) * 100
    """
    if not weights or len(weights) == 0:
        return 0.0
    n = len(weights)
    total = sum(weights)
    if total == 0:
        return 0.0
    normalized = [w / total for w in weights]
    hhi = sum(w ** 2 for w in normalized)
    min_hhi = 1.0 / n
    if n == 1:
        return 100.0
    score = (hhi - min_hhi) / (1 - min_hhi) * 100
    return max(0.0, min(100.0, score))


def compute_aggregate_greeks(positions: list[dict[str, Any]]) -> AggregateGreeks:
    """Sum Greeks across all open positions."""
    agg = AggregateGreeks()
    for pos in positions:
        agg.delta += pos.get("delta") or 0.0
        agg.gamma += pos.get("gamma") or 0.0
        agg.theta += pos.get("theta") or 0.0
        agg.vega += pos.get("vega") or 0.0
    return agg


def compute_greeks_by_symbol(positions: list[dict[str, Any]]) -> list[GreeksBySymbol]:
    """Aggregate Greeks grouped by symbol."""
    symbol_map: dict[str, dict[str, Any]] = {}

    for pos in positions:
        sym = pos.get("symbol", "UNKNOWN")
        if sym not in symbol_map:
            symbol_map[sym] = {
                "delta": 0.0, "gamma": 0.0, "theta": 0.0, "vega": 0.0,
                "notional": 0.0, "sector": pos.get("sector"),
            }
        symbol_map[sym]["delta"] += pos.get("delta") or 0.0
        symbol_map[sym]["gamma"] += pos.get("gamma") or 0.0
        symbol_map[sym]["theta"] += pos.get("theta") or 0.0
        symbol_map[sym]["vega"] += pos.get("vega") or 0.0
        symbol_map[sym]["notional"] += abs(pos.get("entry_cost_basis") or 0.0)

    total_notional = sum(v["notional"] for v in symbol_map.values()) or 1.0

    return [
        GreeksBySymbol(
            symbol=sym,
            sector=data["sector"],
            delta=round(data["delta"], 4),
            gamma=round(data["gamma"], 4),
            theta=round(data["theta"], 4),
            vega=round(data["vega"], 4),
            notional_value=round(data["notional"], 2),
            weight_pct=round(data["notional"] / total_notional * 100, 2),
        )
        for sym, data in symbol_map.items()
    ]


def detect_risk_flags(
    positions: list[dict[str, Any]],
    greeks: AggregateGreeks,
    concentration_score: float,
    total_value: float,
) -> list[RiskFlag]:
    """
    Deterministic rule-based risk flag detection.
    """
    flags: list[RiskFlag] = []

    # ── Delta exposure ────────────────────────────────────────────────────────
    if abs(greeks.delta) > 200:
        flags.append(RiskFlag(
            "delta_exposure", "critical", None,
            f"Portfolio delta is {greeks.delta:.1f} — extreme directional exposure",
            "Reduce directional positions or add delta hedges"
        ))
    elif abs(greeks.delta) > 100:
        flags.append(RiskFlag(
            "delta_exposure", "high", None,
            f"Portfolio delta is {greeks.delta:.1f} — high directional exposure",
            "Consider delta-neutral hedges"
        ))

    # ── Gamma risk ────────────────────────────────────────────────────────────
    if abs(greeks.gamma) > 50:
        flags.append(RiskFlag(
            "gamma_exposure", "high", None,
            f"High gamma {greeks.gamma:.2f} — portfolio is sensitive to large moves",
            "Monitor closely near expiration"
        ))

    # ── Concentration ─────────────────────────────────────────────────────────
    if concentration_score > 80:
        flags.append(RiskFlag(
            "concentration", "high", None,
            f"Portfolio concentration score {concentration_score:.0f}/100 — overdiversified or too concentrated",
            "Diversify across uncorrelated symbols"
        ))
    elif concentration_score > 60:
        flags.append(RiskFlag(
            "concentration", "medium", None,
            f"Moderate concentration score {concentration_score:.0f}/100",
            "Consider adding uncorrelated positions"
        ))

    # ── Expiry clustering ─────────────────────────────────────────────────────
    from datetime import datetime, timezone, timedelta
    now = datetime.now(timezone.utc)
    week_end = now + timedelta(days=7)
    expirations_this_week = sum(
        1 for p in positions
        if p.get("expiry_date") and
        now <= (p["expiry_date"] if isinstance(p["expiry_date"], datetime) else
                datetime.fromisoformat(p["expiry_date"])) <= week_end
    )

    if expirations_this_week >= 3:
        flags.append(RiskFlag(
            "expiry_cluster", "high", None,
            f"{expirations_this_week} positions expire within 7 days",
            "Prepare for assignment, rolls, or closures"
        ))
    elif expirations_this_week >= 2:
        flags.append(RiskFlag(
            "expiry_cluster", "medium", None,
            f"{expirations_this_week} positions expire within 7 days",
            "Review positions approaching expiry"
        ))

    # ── Theta bleed ───────────────────────────────────────────────────────────
    if greeks.theta < -500:
        flags.append(RiskFlag(
            "theta_bleed", "high", None,
            f"Daily theta decay is ${abs(greeks.theta):.0f} — high time decay cost",
            "Ensure daily theta cost is justified by premium collected"
        ))

    # ── Vega risk ─────────────────────────────────────────────────────────────
    if abs(greeks.vega) > 1000:
        flags.append(RiskFlag(
            "vega_exposure", "medium", None,
            f"Portfolio vega {greeks.vega:.0f} — sensitive to IV changes",
            "1% IV move = ${abs(greeks.vega) * 0.01:.0f} P&L impact"
        ))

    return flags


def estimate_scenario_pnl(
    positions: list[dict[str, Any]],
    greeks: AggregateGreeks,
    scenarios: list[tuple[float, float]],  # (price_change_pct, iv_change_pct)
    total_value: float,
) -> list[ScenarioResult]:
    """
    First-order Greek approximation for scenario P&L:
    ΔP ≈ delta * ΔS + 0.5 * gamma * ΔS² + vega * Δσ + theta * Δt

    price_change_pct: % change in underlying (e.g., -10 for -10%)
    iv_change_pct: absolute IV change (e.g., +5 for +5 vol points)
    """
    results: list[ScenarioResult] = []
    S = 100.0  # normalized 100% base

    for price_chg_pct, iv_chg_pct in scenarios:
        delta_s = price_chg_pct / 100.0  # fractional
        delta_sigma = iv_chg_pct / 100.0

        # First-order approximation (contract-level, simplified)
        pnl_delta = greeks.delta * delta_s * S
        pnl_gamma = 0.5 * greeks.gamma * (delta_s * S) ** 2
        pnl_vega = greeks.vega * delta_sigma
        pnl_theta = 0.0  # assume instantaneous move

        estimated_pnl = pnl_delta + pnl_gamma + pnl_vega + pnl_theta
        pnl_pct = (estimated_pnl / total_value * 100) if total_value != 0 else 0.0

        results.append(ScenarioResult(
            scenario_name=f"{'↑' if price_chg_pct > 0 else '↓'}{abs(price_chg_pct):.0f}% price / "
                           f"{'↑' if iv_chg_pct > 0 else '↓'}{abs(iv_chg_pct):.0f}% IV",
            price_change_pct=price_chg_pct,
            iv_change_pct=iv_chg_pct,
            estimated_pnl=round(estimated_pnl, 2),
            estimated_pnl_pct=round(pnl_pct, 2),
        ))

    return results


DEFAULT_SCENARIOS: list[tuple[float, float]] = [
    (-20, +10),  # crash + vol spike
    (-10, +5),
    (-5, +2),
    (0, 0),      # no change
    (+5, -2),
    (+10, -5),
    (+20, -10),  # rally + vol crush
]


def compute_portfolio_risk(
    positions: list[dict[str, Any]],
    account_size_usd: float = 100_000.0,
) -> PortfolioRiskReport:
    """
    Main entry point for portfolio risk computation.

    positions: list of position dicts with fields matching Position model.
    """
    from datetime import datetime, timezone, timedelta

    if not positions:
        return PortfolioRiskReport(
            greeks=AggregateGreeks(),
            total_value=0.0,
        )

    greeks = compute_aggregate_greeks(positions)
    greeks_by_symbol = compute_greeks_by_symbol(positions)

    # P&L aggregation
    total_value = sum(abs(p.get("current_value") or 0.0) for p in positions)
    total_unrealized_pnl = sum((p.get("unrealized_pnl") or 0.0) for p in positions)
    total_unrealized_pnl_pct = (
        (total_unrealized_pnl / total_value * 100) if total_value > 0 else 0.0
    )

    # Concentration
    notionals = [abs(p.get("entry_cost_basis") or 0.0) for p in positions]
    concentration_score = _herfindahl_concentration(notionals)

    # Max loss estimate
    max_loss_estimate = sum(abs(p.get("max_loss") or 0.0) for p in positions)

    # Risk flags
    risk_flags = detect_risk_flags(positions, greeks, concentration_score, total_value)

    # Scenarios
    scenarios = estimate_scenario_pnl(positions, greeks, DEFAULT_SCENARIOS, total_value)

    # Expiry clustering
    now = datetime.now(timezone.utc)
    week_end = now + timedelta(days=7)
    two_weeks_end = now + timedelta(days=14)

    def parse_dt(d: Any) -> datetime | None:
        if d is None:
            return None
        if isinstance(d, datetime):
            return d
        try:
            return datetime.fromisoformat(str(d))
        except Exception:
            return None

    exp_this_week = sum(
        1 for p in positions
        if (dt := parse_dt(p.get("expiry_date"))) and now <= dt <= week_end
    )
    exp_next_week = sum(
        1 for p in positions
        if (dt := parse_dt(p.get("expiry_date"))) and week_end < dt <= two_weeks_end
    )

    # Portfolio beta (approximate — would need market data)
    # Simple heuristic: weighted average of position betas if available
    betas = [p.get("beta", 1.0) for p in positions if p.get("beta") is not None]
    portfolio_beta = sum(betas) / len(betas) if betas else None

    return PortfolioRiskReport(
        greeks=greeks,
        greeks_by_symbol=greeks_by_symbol,
        total_value=round(total_value, 2),
        total_unrealized_pnl=round(total_unrealized_pnl, 2),
        total_unrealized_pnl_pct=round(total_unrealized_pnl_pct, 2),
        max_loss_estimate=round(max_loss_estimate, 2),
        portfolio_beta=portfolio_beta,
        concentration_score=round(concentration_score, 1),
        risk_flags=risk_flags,
        scenarios=scenarios,
        expirations_this_week=exp_this_week,
        expirations_next_week=exp_next_week,
        positions_count=len(positions),
    )
