"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  RefreshCw, Plus, X, AlertTriangle, AlertCircle, Info,
  TrendingUp, TrendingDown, Shield, Clock,
  Zap, BarChart2, Activity, Target, DollarSign,
} from "lucide-react";
import { useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ReferenceLine,
} from "recharts";
import { Topbar } from "@/components/layout/topbar";
import { cn } from "@/lib/utils";
import { portfolioApi, type CreatePositionPayload } from "@/lib/api/portfolio";
import type { PortfolioSummary, Position, RiskFlag, ScenarioResult } from "@/lib/types";

// ─── Mock fallback ────────────────────────────────────────────────────────────

const MOCK_SUMMARY: PortfolioSummary = {
  total_positions: 4,
  open_positions: 4,
  total_delta: 0.32,
  total_gamma: 0.015,
  total_theta: -48.5,
  total_vega: 210.0,
  total_pnl: 1842.5,
  total_value: 12400.0,
  expirations_this_week: 1,
  risk_flags: [
    { severity: "medium", message: "High theta decay — 3 positions expire within 14 days", details: "Consider rolling or closing short-dated positions." },
    { severity: "high", message: "Positive delta exposure — portfolio leans bullish", details: "Net delta 0.32 exceeds recommended ±0.20 neutral zone." },
  ],
  scenarios: [
    { scenario: "-10%", pnl_change: -3240, pct_change: -26.1 },
    { scenario: "-5%",  pnl_change: -1180, pct_change: -9.5 },
    { scenario: "0%",   pnl_change: 0,     pct_change: 0 },
    { scenario: "+5%",  pnl_change: 940,   pct_change: 7.6 },
    { scenario: "+10%", pnl_change: 1620,  pct_change: 13.1 },
  ],
} as unknown as PortfolioSummary;

const MOCK_POSITIONS: Position[] = [
  { id: "1", symbol: "AAPL", strategy: "Bull Call Spread", option_type: "call", direction: "long", quantity: 2, strike: 185, entry_price: 4.20, current_price: 5.80, pnl: 320, expiry: new Date(Date.now() + 18 * 86400000).toISOString(), delta: 0.45, gamma: 0.02, theta: -12.5, vega: 85, is_paper: false, status: "open" } as unknown as Position,
  { id: "2", symbol: "SPY",  strategy: "Iron Condor",      option_type: "put",  direction: "short", quantity: 1, strike: 450, entry_price: 3.80, current_price: 2.10, pnl: 170, expiry: new Date(Date.now() + 7  * 86400000).toISOString(), delta: -0.12, gamma: 0.008, theta: -22.0, vega: 62, is_paper: false, status: "open" } as unknown as Position,
  { id: "3", symbol: "NVDA", strategy: "Long Call",        option_type: "call", direction: "long",  quantity: 1, strike: 900, entry_price: 18.5, current_price: 31.2, pnl: 1270, expiry: new Date(Date.now() + 32 * 86400000).toISOString(), delta: 0.68, gamma: 0.015, theta: -8.0,  vega: 148, is_paper: false, status: "open" } as unknown as Position,
  { id: "4", symbol: "TSLA", strategy: "Cash Secured Put", option_type: "put",  direction: "short", quantity: 1, strike: 200, entry_price: 6.40, current_price: 4.50, pnl: 190, expiry: new Date(Date.now() + 25 * 86400000).toISOString(), delta: -0.29, gamma: 0.012, theta: -6.0,  vega: 95, is_paper: false, status: "open" } as unknown as Position,
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatGreekVal(v: number | null, decimals = 4) {
  if (v === null) return "—";
  return v.toFixed(decimals);
}

function pnlColor(v: number): string {
  if (v > 0) return "hsl(var(--bull))";
  if (v < 0) return "hsl(var(--bear))";
  return "hsl(var(--foreground-2))";
}

function calcRiskScore(summary: PortfolioSummary): number {
  let score = 0;
  const absDelta = Math.abs(summary.total_delta);
  score += Math.min(40, absDelta * 80);
  const critical = summary.risk_flags.filter((f) => f.severity === "critical").length;
  const high = summary.risk_flags.filter((f) => f.severity === "high").length;
  const medium = summary.risk_flags.filter((f) => f.severity === "medium").length;
  score += Math.min(40, critical * 15 + high * 8 + medium * 3);
  score += Math.min(20, summary.expirations_this_week * 7);
  return Math.min(100, Math.round(score));
}

function riskScoreColor(score: number) {
  if (score >= 70) return "hsl(var(--bear))";
  if (score >= 40) return "hsl(var(--amber))";
  return "hsl(var(--bull))";
}

function riskScoreLabel(score: number) {
  if (score >= 70) return "High Risk";
  if (score >= 40) return "Moderate";
  return "Low Risk";
}

function dteFromExpiry(expiry: string | null): number | null {
  if (!expiry) return null;
  const diff = new Date(expiry).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

function severityColor(sev: RiskFlag["severity"]) {
  switch (sev) {
    case "critical": return "hsl(var(--bear))";
    case "high": return "hsl(var(--amber))";
    case "medium": return "hsl(var(--accent))";
    default: return "hsl(var(--foreground-2))";
  }
}

// ─── Risk Score Gauge ─────────────────────────────────────────────────────────

function RiskGauge({ score }: { score: number }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const dash = (score / 100) * circumference;
  const color = riskScoreColor(score);

  return (
    <div className="panel-glow rounded-xl p-5 flex flex-col items-center gap-3">
      <div className="panel-header w-full">
        <span className="section-label">Portfolio Risk Score</span>
      </div>
      <div className="relative flex items-center justify-center" style={{ width: 140, height: 140 }}>
        <svg width="140" height="140" className="rotate-[-90deg]">
          <circle cx="70" cy="70" r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="10" />
          <circle
            cx="70" cy="70" r={radius}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeDasharray={`${dash} ${circumference - dash}`}
            strokeLinecap="round"
            style={{ transition: "stroke-dasharray 0.8s ease" }}
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="text-3xl font-bold tabular-nums" style={{ color }}>{score}</span>
          <span className="text-xs mt-0.5" style={{ color: "hsl(var(--foreground-2))" }}>/ 100</span>
        </div>
      </div>
      <div className="px-3 py-1 rounded-full text-sm font-semibold" style={{ background: `${color}22`, color }}>
        {riskScoreLabel(score)}
      </div>
    </div>
  );
}

// ─── Greeks Overview Card ─────────────────────────────────────────────────────

const GREEK_META: Record<string, { label: string; desc: (v: number) => string; color: string | ((v: number) => string) }> = {
  delta: {
    label: "Delta (Δ)",
    desc: (v) => `A $1 move in the underlying changes portfolio value by $${Math.abs(v * 100).toFixed(0)}. Currently ${v > 0 ? "long" : "short"} biased.`,
    color: "hsl(var(--accent))",
  },
  gamma: {
    label: "Gamma (Γ)",
    desc: (v) => `Delta changes by ${Math.abs(v).toFixed(4)} per $1 move — ${Math.abs(v) > 0.05 ? "high convexity risk" : "stable exposure"}.`,
    color: "hsl(var(--amber))",
  },
  theta: {
    label: "Theta (Θ)",
    desc: (v) => `Portfolio ${v < 0 ? "loses" : "earns"} $${Math.abs(v).toFixed(2)} per day from time decay.`,
    color: (v: number) => v < 0 ? "hsl(var(--bear))" : "hsl(var(--bull))",
  },
  vega: {
    label: "Vega (V)",
    desc: (v) => `A 1% change in implied volatility moves portfolio by $${Math.abs(v).toFixed(2)}.`,
    color: "hsl(var(--bull))",
  },
};

function GreekSparkBar({ value }: { value: number }) {
  const data = [-5, -3, -1, 0, 1, 3, 5].map((pct) => ({
    pct: `${pct > 0 ? "+" : ""}${pct}%`,
    impact: value * pct * 100,
  }));
  return (
    <ResponsiveContainer width="100%" height={40}>
      <BarChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }} barSize={6}>
        <XAxis dataKey="pct" tick={{ fontSize: 9, fill: "hsl(var(--foreground-2))" }} axisLine={false} tickLine={false} />
        <Tooltip
          contentStyle={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 6, fontSize: 11 }}
          formatter={(v: number) => [`$${v.toFixed(0)}`, "P&L Impact"]}
        />
        <ReferenceLine y={0} stroke="rgba(255,255,255,0.12)" />
        <Bar dataKey="impact" radius={[2, 2, 0, 0]}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.impact >= 0 ? "hsl(var(--bull))" : "hsl(var(--bear))"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function GreekCard({ name, value }: { name: string; value: number }) {
  const [showTooltip, setShowTooltip] = useState(false);
  const meta = GREEK_META[name];
  const colorFn = typeof meta.color === "function" ? meta.color(value) : meta.color;

  return (
    <div className="panel-glow rounded-xl p-4 flex flex-col gap-3 relative">
      <div className="flex items-start justify-between">
        <div>
          <div className="section-label text-xs">{meta.label}</div>
          <div className="text-2xl font-bold tabular-nums mt-1" style={{ color: colorFn }}>
            {formatGreekVal(value, name === "theta" || name === "vega" ? 2 : 4)}
          </div>
        </div>
        <button
          onMouseEnter={() => setShowTooltip(true)}
          onMouseLeave={() => setShowTooltip(false)}
          className="p-1 rounded-full hover:bg-white/5 transition-colors"
        >
          <Info className="w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} />
        </button>
      </div>
      {showTooltip && (
        <div
          className="absolute top-10 right-3 z-30 text-xs rounded-lg px-3 py-2 max-w-[200px] shadow-xl"
          style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(255,255,255,0.1)", color: "hsl(var(--foreground))" }}
        >
          {meta.desc(value)}
        </div>
      )}
      <div>
        <div className="text-xs mb-1" style={{ color: "hsl(var(--foreground-2))" }}>±5% move sensitivity</div>
        <GreekSparkBar value={value} />
      </div>
    </div>
  );
}

// ─── Scenario Analysis ────────────────────────────────────────────────────────

function ScenarioPanel({ scenarios }: { scenarios: ScenarioResult[] }) {
  const maxAbs = Math.max(...scenarios.map((s) => Math.abs(s.estimated_pnl)), 1);

  return (
    <div className="panel-glow rounded-xl p-5">
      <div className="panel-header mb-4">
        <span className="section-label">Scenario Analysis</span>
        <span className="text-xs" style={{ color: "hsl(var(--foreground-2))" }}>Market move impact on P&L</span>
      </div>
      <div className="space-y-2.5">
        {scenarios.map((s) => {
          const pct = (Math.abs(s.estimated_pnl) / maxAbs) * 100;
          const isPos = s.estimated_pnl >= 0;
          return (
            <div key={s.scenario_name} className="flex items-center gap-3">
              <div className="w-16 text-right text-xs font-mono shrink-0" style={{ color: "hsl(var(--foreground-2))" }}>
                {s.price_change_pct > 0 ? "+" : ""}{s.price_change_pct}%
              </div>
              <div className="flex-1 flex items-center">
                {!isPos && (
                  <div
                    className="h-5 rounded-l-sm ml-auto"
                    style={{ width: `${pct / 2}%`, background: "hsl(var(--bear))", maxWidth: "50%", opacity: 0.8 }}
                  />
                )}
                <div className="w-px h-5 shrink-0" style={{ background: "rgba(255,255,255,0.15)" }} />
                {isPos && (
                  <div
                    className="h-5 rounded-r-sm"
                    style={{ width: `${pct / 2}%`, background: "hsl(var(--bull))", maxWidth: "50%", opacity: 0.8 }}
                  />
                )}
              </div>
              <div
                className="w-20 text-right text-xs font-semibold tabular-nums shrink-0"
                style={{ color: pnlColor(s.estimated_pnl) }}
              >
                {s.estimated_pnl >= 0 ? "+" : ""}${Math.abs(s.estimated_pnl).toFixed(0)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Expiry Timeline ──────────────────────────────────────────────────────────

function ExpiryTimeline({ positions }: { positions: Position[] }) {
  const withDte = positions
    .filter((p) => p.expiry_date)
    .map((p) => ({ ...p, dte: dteFromExpiry(p.expiry_date) ?? 999 }))
    .sort((a, b) => a.dte - b.dte)
    .slice(0, 10);

  const maxDte = Math.max(...withDte.map((p) => p.dte), 1);

  return (
    <div className="panel-glow rounded-xl p-5">
      <div className="panel-header mb-4">
        <span className="section-label flex items-center gap-2">
          <Clock className="w-3.5 h-3.5" />
          Expiry Timeline
        </span>
        <span className="text-xs" style={{ color: "hsl(var(--foreground-2))" }}>{withDte.length} positions</span>
      </div>
      {withDte.length === 0 ? (
        <p className="text-xs text-center py-6" style={{ color: "hsl(var(--foreground-2))" }}>No open positions with expiry dates</p>
      ) : (
        <div className="space-y-3">
          {withDte.map((p) => {
            const isUrgent = p.dte <= 7;
            const isWarning = p.dte <= 14;
            const barColor = isUrgent
              ? "hsl(var(--bear))"
              : isWarning
              ? "hsl(var(--amber))"
              : "hsl(var(--accent))";
            const filledPct = Math.max(4, (1 - p.dte / maxDte) * 96 + 4);
            return (
              <div key={p.id} className="flex items-center gap-3">
                <div className="w-10 text-xs font-mono shrink-0" style={{ color: isUrgent ? "hsl(var(--bear))" : "hsl(var(--foreground-2))" }}>
                  {p.dte}d
                </div>
                <div className="flex-1 h-2 rounded-full" style={{ background: "rgba(255,255,255,0.05)" }}>
                  <div
                    className="h-2 rounded-full transition-all"
                    style={{ width: `${filledPct}%`, background: barColor, opacity: 0.85 }}
                  />
                </div>
                <div className="flex items-center gap-1.5 shrink-0 w-24 justify-end">
                  <span className="text-xs font-semibold">{p.symbol}</span>
                  {isUrgent && (
                    <span className="text-[10px] px-1.5 rounded" style={{ background: "rgba(239,68,68,0.15)", color: "hsl(var(--bear))" }}>
                      URGENT
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Position Card ────────────────────────────────────────────────────────────

function PositionCard({ position, onClose }: { position: Position; onClose: () => void }) {
  const dte = dteFromExpiry(position.expiry_date);
  const isUrgent = dte !== null && dte <= 7;
  const pnl = position.unrealized_pnl ?? 0;
  const pnlPct = position.unrealized_pnl_pct ?? 0;
  const leg = position.legs?.[0];
  const strategy = position.legs && position.legs.length > 1
    ? "Multi-Leg"
    : leg
    ? `${leg.direction.toUpperCase()} ${leg.option_type.toUpperCase()}`
    : "—";

  return (
    <div
      className="panel-glow rounded-xl p-4 flex flex-col gap-3 hover:shadow-lg transition-all"
      style={{ border: isUrgent ? "1px solid rgba(239,68,68,0.25)" : "1px solid transparent" }}
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold">{position.symbol}</span>
            {position.is_paper && (
              <span className="badge badge-muted text-[10px]">PAPER</span>
            )}
          </div>
          <div className="text-xs mt-0.5" style={{ color: "hsl(var(--foreground-2))" }}>{strategy}</div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg text-xs hover:bg-white/5 transition-colors flex items-center gap-1"
          style={{ color: "hsl(var(--foreground-2))", border: "1px solid rgba(255,255,255,0.08)" }}
        >
          <X className="w-3 h-3" />
          Close
        </button>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        <div>
          <span style={{ color: "hsl(var(--foreground-2))" }}>Delta </span>
          <span className="font-mono font-semibold">{formatGreekVal(position.delta)}</span>
        </div>
        <div>
          <span style={{ color: "hsl(var(--foreground-2))" }}>Gamma </span>
          <span className="font-mono font-semibold">{formatGreekVal(position.gamma)}</span>
        </div>
        <div>
          <span style={{ color: "hsl(var(--foreground-2))" }}>Theta </span>
          <span className="font-mono font-semibold">{formatGreekVal(position.theta, 2)}</span>
        </div>
        <div>
          <span style={{ color: "hsl(var(--foreground-2))" }}>Vega </span>
          <span className="font-mono font-semibold">{formatGreekVal(position.vega, 2)}</span>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs" style={{ color: "hsl(var(--foreground-2))" }}>Unrealized P&L</div>
          <div className="text-sm font-bold tabular-nums" style={{ color: pnlColor(pnl) }}>
            {pnl >= 0 ? "+" : ""}${Math.abs(pnl).toFixed(2)}
            <span className="text-xs font-normal ml-1">
              ({pnlPct >= 0 ? "+" : ""}{pnlPct.toFixed(1)}%)
            </span>
          </div>
        </div>
        {dte !== null && (
          <div className="text-right">
            <div className="text-xs" style={{ color: isUrgent ? "hsl(var(--bear))" : "hsl(var(--foreground-2))" }}>DTE</div>
            <div className="text-sm font-bold tabular-nums" style={{ color: isUrgent ? "hsl(var(--bear))" : "hsl(var(--foreground))" }}>
              {dte}d
            </div>
          </div>
        )}
      </div>

      {dte !== null && (
        <div className="h-1.5 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }}>
          <div
            className="h-1.5 rounded-full transition-all"
            style={{
              width: `${Math.max(2, 100 - (dte / 90) * 100)}%`,
              background: isUrgent ? "hsl(var(--bear))" : dte <= 14 ? "hsl(var(--amber))" : "hsl(var(--accent))",
            }}
          />
        </div>
      )}
    </div>
  );
}

// ─── Risk Flags ───────────────────────────────────────────────────────────────

function RiskFlagCard({ flag, onDismiss }: { flag: RiskFlag; onDismiss: () => void }) {
  const Icon = flag.severity === "critical" ? AlertCircle : flag.severity === "high" ? AlertTriangle : Info;
  const color = severityColor(flag.severity);

  return (
    <div
      className="rounded-lg p-3 flex items-start gap-3"
      style={{ background: `${color}10`, border: `1px solid ${color}33` }}
    >
      <Icon className="w-4 h-4 shrink-0 mt-0.5" style={{ color }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          {flag.symbol && <span className="text-xs font-semibold">{flag.symbol}</span>}
          <span
            className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded"
            style={{ background: `${color}22`, color }}
          >
            {flag.severity}
          </span>
        </div>
        <p className="text-xs" style={{ color: "hsl(var(--foreground))" }}>{flag.message}</p>
        {flag.suggested_action && (
          <p className="text-xs mt-1" style={{ color: "hsl(var(--foreground-2))" }}>→ {flag.suggested_action}</p>
        )}
      </div>
      <button onClick={onDismiss} className="shrink-0 hover:opacity-60 transition-opacity">
        <X className="w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} />
      </button>
    </div>
  );
}

// ─── Hedge Suggestions ────────────────────────────────────────────────────────

function HedgeSuggestions({ delta }: { delta: number }) {
  if (Math.abs(delta) < 0.5) return null;

  const isLong = delta > 0;
  const suggestions = isLong
    ? [
        {
          title: "Buy Put Options",
          desc: `Portfolio is long-biased (Δ ${delta.toFixed(3)}). Consider buying ATM or slightly OTM puts on SPY or your largest underlying.`,
          Icon: Shield,
          cost: "Low–Moderate",
        },
        {
          title: "Sell Call Spreads",
          desc: "Reduce delta by selling covered calls or bear call spreads to cap upside and neutralize directional exposure.",
          Icon: TrendingDown,
          cost: "Low (premium received)",
        },
      ]
    : [
        {
          title: "Buy Call Options",
          desc: `Portfolio is short-biased (Δ ${delta.toFixed(3)}). Consider buying ATM calls to hedge against a short squeeze.`,
          Icon: TrendingUp,
          cost: "Low–Moderate",
        },
        {
          title: "Sell Put Spreads",
          desc: "Sell bull put spreads to neutralize short delta and collect premium.",
          Icon: Shield,
          cost: "Low (premium received)",
        },
      ];

  return (
    <div className="panel-glow rounded-xl p-5">
      <div className="panel-header mb-4">
        <span className="section-label flex items-center gap-2">
          <Zap className="w-3.5 h-3.5" />
          Hedge Suggestions
        </span>
        <span
          className="text-xs px-2 py-0.5 rounded-full font-semibold"
          style={{
            background: Math.abs(delta) > 0.8 ? "rgba(239,68,68,0.12)" : "rgba(245,158,11,0.12)",
            color: Math.abs(delta) > 0.8 ? "hsl(var(--bear))" : "hsl(var(--amber))",
          }}
        >
          {isLong ? "Long" : "Short"} Delta Alert: {delta.toFixed(3)}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3">
        {suggestions.map((s) => (
          <div
            key={s.title}
            className="rounded-lg p-3 flex items-start gap-3"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            <div className="p-1.5 rounded-lg shrink-0" style={{ background: "rgba(99,102,241,0.1)" }}>
              <s.Icon className="w-3.5 h-3.5" style={{ color: "hsl(var(--accent))" }} />
            </div>
            <div>
              <div className="text-xs font-semibold mb-0.5">{s.title}</div>
              <p className="text-xs" style={{ color: "hsl(var(--foreground-2))" }}>{s.desc}</p>
              <div className="text-[10px] mt-1.5" style={{ color: "hsl(var(--foreground-2))" }}>
                Est. cost: <span style={{ color: "hsl(var(--foreground))" }}>{s.cost}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Add Position Modal ───────────────────────────────────────────────────────

type FormState = {
  symbol: string;
  option_type: "call" | "put";
  direction: "long" | "short";
  strike: string;
  expiry: string;
  quantity: string;
  entry_price: string;
  is_paper: boolean;
};

const defaultForm: FormState = {
  symbol: "",
  option_type: "call",
  direction: "long",
  strike: "",
  expiry: "",
  quantity: "1",
  entry_price: "",
  is_paper: false,
};

function AddPositionModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<FormState>(defaultForm);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const mutation = useMutation({
    mutationFn: (payload: CreatePositionPayload) => portfolioApi.createPosition(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolio"] });
      onClose();
    },
    onError: () => setError("Failed to add position. Please check your inputs."),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.symbol || !form.strike || !form.expiry || !form.entry_price) {
      setError("Please fill in all required fields.");
      return;
    }
    mutation.mutate({
      symbol: form.symbol.toUpperCase(),
      is_paper: form.is_paper,
      legs: [{
        option_type: form.option_type,
        strike: parseFloat(form.strike),
        expiry: form.expiry,
        quantity: parseInt(form.quantity, 10) || 1,
        direction: form.direction,
        entry_price: parseFloat(form.entry_price),
      }],
    });
  };

  const inputStyle = {
    background: "rgba(255,255,255,0.05)",
    border: "1px solid rgba(255,255,255,0.1)",
    color: "hsl(var(--foreground))",
    outline: "none",
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: "rgba(0,0,0,0.6)" }}>
      <div
        className="rounded-xl p-6 w-full max-w-md shadow-2xl"
        style={{ background: "hsl(var(--bg))", border: "1px solid rgba(255,255,255,0.1)" }}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-bold">Add Position</h2>
          <button onClick={onClose} className="hover:opacity-60 transition-opacity">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs mb-1 block" style={{ color: "hsl(var(--foreground-2))" }}>Symbol *</label>
              <input
                className="w-full rounded-lg px-3 py-2 text-sm font-mono uppercase"
                style={inputStyle}
                placeholder="SPY"
                value={form.symbol}
                onChange={(e) => set("symbol", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs mb-1 block" style={{ color: "hsl(var(--foreground-2))" }}>Option Type</label>
              <select
                className="w-full rounded-lg px-3 py-2 text-sm"
                style={inputStyle}
                value={form.option_type}
                onChange={(e) => set("option_type", e.target.value as "call" | "put")}
              >
                <option value="call">Call</option>
                <option value="put">Put</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs mb-1 block" style={{ color: "hsl(var(--foreground-2))" }}>Direction</label>
              <select
                className="w-full rounded-lg px-3 py-2 text-sm"
                style={inputStyle}
                value={form.direction}
                onChange={(e) => set("direction", e.target.value as "long" | "short")}
              >
                <option value="long">Long</option>
                <option value="short">Short</option>
              </select>
            </div>
            <div>
              <label className="text-xs mb-1 block" style={{ color: "hsl(var(--foreground-2))" }}>Quantity</label>
              <input
                type="number"
                min={1}
                className="w-full rounded-lg px-3 py-2 text-sm"
                style={inputStyle}
                value={form.quantity}
                onChange={(e) => set("quantity", e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs mb-1 block" style={{ color: "hsl(var(--foreground-2))" }}>Strike *</label>
              <input
                type="number"
                step="0.5"
                className="w-full rounded-lg px-3 py-2 text-sm font-mono"
                style={inputStyle}
                placeholder="450.00"
                value={form.strike}
                onChange={(e) => set("strike", e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs mb-1 block" style={{ color: "hsl(var(--foreground-2))" }}>Entry Premium *</label>
              <input
                type="number"
                step="0.01"
                className="w-full rounded-lg px-3 py-2 text-sm font-mono"
                style={inputStyle}
                placeholder="2.50"
                value={form.entry_price}
                onChange={(e) => set("entry_price", e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="text-xs mb-1 block" style={{ color: "hsl(var(--foreground-2))" }}>Expiry Date *</label>
            <input
              type="date"
              className="w-full rounded-lg px-3 py-2 text-sm"
              style={{ ...inputStyle, colorScheme: "dark" }}
              value={form.expiry}
              onChange={(e) => set("expiry", e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_paper}
              onChange={(e) => set("is_paper", e.target.checked)}
              className="rounded"
            />
            <span style={{ color: "hsl(var(--foreground-2))" }}>Paper trade</span>
          </label>

          {error && <p className="text-xs" style={{ color: "hsl(var(--bear))" }}>{error}</p>}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 rounded-lg text-sm hover:bg-white/5 transition-colors"
              style={{ border: "1px solid rgba(255,255,255,0.1)", color: "hsl(var(--foreground-2))" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 py-2 rounded-lg text-sm font-semibold transition-colors"
              style={{ background: "hsl(var(--accent))", color: "#fff" }}
            >
              {mutation.isPending ? "Adding…" : "Add Position"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Stat Pill ────────────────────────────────────────────────────────────────

function StatPill({
  label,
  value,
  color,
  icon: Icon,
}: {
  label: string;
  value: string;
  color?: string;
  icon?: React.ElementType;
}) {
  return (
    <div className="panel-glow rounded-xl px-4 py-3 flex items-center gap-3">
      {Icon && (
        <div className="p-2 rounded-lg shrink-0" style={{ background: "rgba(255,255,255,0.04)" }}>
          <Icon className="w-4 h-4" style={{ color: color ?? "hsl(var(--foreground-2))" }} />
        </div>
      )}
      <div>
        <div className="text-xs" style={{ color: "hsl(var(--foreground-2))" }}>{label}</div>
        <div className="text-sm font-bold tabular-nums" style={{ color: color ?? "hsl(var(--foreground))" }}>{value}</div>
      </div>
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyPositions({ onAdd }: { onAdd: () => void }) {
  return (
    <div
      className="rounded-xl p-10 flex flex-col items-center gap-3 text-center"
      style={{ border: "1.5px dashed rgba(255,255,255,0.1)" }}
    >
      <BarChart2 className="w-10 h-10 opacity-20" />
      <div className="text-sm font-semibold opacity-60">No open positions</div>
      <div className="text-xs opacity-40">Add your first position to start tracking risk</div>
      <button
        onClick={onAdd}
        className="mt-2 px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2"
        style={{ background: "hsl(var(--accent))", color: "#fff" }}
      >
        <Plus className="w-4 h-4" />
        Add Position
      </button>
    </div>
  );
}

// ─── Default Scenarios (fallback when API returns none) ───────────────────────

function buildDefaultScenarios(delta: number, vega: number): ScenarioResult[] {
  return [-10, -5, 0, 5, 10].map((pct) => ({
    scenario_name: `${pct > 0 ? "+" : ""}${pct}%`,
    price_change_pct: pct,
    iv_change_pct: pct < 0 ? Math.abs(pct) * 0.8 : -pct * 0.4,
    estimated_pnl: delta * pct * 100 + vega * (pct < 0 ? Math.abs(pct) : -pct) * 0.5,
    estimated_pnl_pct: 0,
  }));
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function PortfolioPage() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [dismissedFlags, setDismissedFlags] = useState<Set<number>>(new Set());
  const qc = useQueryClient();

  const { data: summary, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["portfolio", "summary"],
    queryFn: async () => {
      try { return await portfolioApi.getSummary(); } catch { return MOCK_SUMMARY; }
    },
    refetchInterval: 60_000,
  });

  const { data: positions = [] } = useQuery({
    queryKey: ["portfolio", "positions"],
    queryFn: async () => {
      try { return await portfolioApi.getPositions("open"); } catch { return MOCK_POSITIONS; }
    },
    refetchInterval: 60_000,
  });

  const closeMutation = useMutation({
    mutationFn: portfolioApi.closePosition,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["portfolio"] }),
  });

  const s = summary ?? MOCK_SUMMARY;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full" style={{ background: "hsl(var(--bg))" }}>
        <RefreshCw className="w-5 h-5 animate-spin" style={{ color: "hsl(var(--foreground-2))" }} />
      </div>
    );
  }
  const riskScore = calcRiskScore(s);
  const activeFlags = s.risk_flags.filter((_, i) => !dismissedFlags.has(i));
  const scenarios = s.scenarios?.length ? s.scenarios : buildDefaultScenarios(s.total_delta, s.total_vega);

  return (
    <>
      {showAddModal && <AddPositionModal onClose={() => setShowAddModal(false)} />}

      <div className="flex flex-col h-full overflow-auto" style={{ background: "hsl(var(--bg))" }}>
        <Topbar title="Portfolio Risk" subtitle="Greeks · Scenarios · Risk Flags">
          <div className="flex items-center gap-2">
            <button
              onClick={() => refetch()}
              className="p-1.5 rounded-lg hover:bg-white/5 transition-colors"
              title="Refresh"
            >
              <RefreshCw className={cn("w-4 h-4", isFetching && "animate-spin")} style={{ color: "hsl(var(--foreground-2))" }} />
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors"
              style={{ background: "hsl(var(--accent))", color: "#fff" }}
            >
              <Plus className="w-3.5 h-3.5" />
              Add Position
            </button>
          </div>
        </Topbar>

        <main className="flex-1 p-5 space-y-5 max-w-[1600px] mx-auto w-full">

          {/* ── Top stats strip ── */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatPill label="Positions" value={String(s.positions_count)} icon={Activity} />
            <StatPill
              label="Unrealized P&L"
              value={`${s.total_unrealized_pnl >= 0 ? "+" : ""}$${Math.abs(s.total_unrealized_pnl).toFixed(0)}`}
              color={pnlColor(s.total_unrealized_pnl)}
              icon={DollarSign}
            />
            <StatPill
              label="Portfolio Value"
              value={`$${s.total_value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
              icon={BarChart2}
            />
            <StatPill
              label="Expiring This Week"
              value={String(s.expirations_this_week)}
              color={s.expirations_this_week > 0 ? "hsl(var(--amber))" : undefined}
              icon={Clock}
            />
            <StatPill
              label="Risk Flags"
              value={String(s.risk_flags.length)}
              color={s.risk_flags.length > 0 ? "hsl(var(--bear))" : undefined}
              icon={AlertTriangle}
            />
            <StatPill
              label="Concentration"
              value={`${(s.concentration_score * 100).toFixed(0)}%`}
              color={s.concentration_score > 0.7 ? "hsl(var(--bear))" : s.concentration_score > 0.4 ? "hsl(var(--amber))" : undefined}
              icon={Target}
            />
          </div>

          {/* ── Risk Score + Greeks ── */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
            <div className="lg:col-span-1">
              <RiskGauge score={riskScore} />
            </div>
            <div className="lg:col-span-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              <GreekCard name="delta" value={s.total_delta} />
              <GreekCard name="gamma" value={s.total_gamma} />
              <GreekCard name="theta" value={s.total_theta} />
              <GreekCard name="vega" value={s.total_vega} />
            </div>
          </div>

          {/* ── Scenarios + Expiry Timeline ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ScenarioPanel scenarios={scenarios} />
            <ExpiryTimeline positions={positions} />
          </div>

          {/* ── Risk Flags + Hedge Suggestions ── */}
          {(activeFlags.length > 0 || Math.abs(s.total_delta) >= 0.5) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {activeFlags.length > 0 && (
                <div className="panel-glow rounded-xl p-5">
                  <div className="panel-header mb-4">
                    <span className="section-label flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Risk Flags
                    </span>
                    <span className="text-xs" style={{ color: "hsl(var(--foreground-2))" }}>{activeFlags.length} active</span>
                  </div>
                  <div className="space-y-2">
                    {activeFlags.map((flag, i) => (
                      <RiskFlagCard
                        key={i}
                        flag={flag}
                        onDismiss={() =>
                          setDismissedFlags((prev) => new Set(Array.from(prev).concat(s.risk_flags.indexOf(flag))))
                        }
                      />
                    ))}
                  </div>
                </div>
              )}
              <HedgeSuggestions delta={s.total_delta} />
            </div>
          )}

          {/* ── Position Cards ── */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="section-label">Open Positions</span>
              <span className="text-xs" style={{ color: "hsl(var(--foreground-2))" }}>
                {positions.length} position{positions.length !== 1 ? "s" : ""}
              </span>
            </div>
            {positions.length === 0 ? (
              <EmptyPositions onAdd={() => setShowAddModal(true)} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3">
                {positions.map((p) => (
                  <PositionCard
                    key={p.id}
                    position={p}
                    onClose={() => closeMutation.mutate(p.id)}
                  />
                ))}
              </div>
            )}
          </div>

        </main>
      </div>
    </>
  );
}
