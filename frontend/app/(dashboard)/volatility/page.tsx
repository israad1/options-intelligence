"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useCallback } from "react";
import { Topbar } from "@/components/layout/topbar";
import { terminalApi, type VolLabData } from "@/lib/api/terminal";
import { cn } from "@/lib/utils";
import { Search, TrendingUp, TrendingDown, Minus, Zap, Target, BarChart2, Activity } from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, ComposedChart,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine,
  ReferenceArea, Cell,
} from "recharts";

const DEFAULT_TICKER = "AAPL";
const QUICK_TICKERS = ["AAPL", "NVDA", "TSLA", "SPY", "QQQ", "META", "MSFT", "AMZN"];
const TABS = ["IV History", "Skew", "Term Structure"] as const;
type Tab = typeof TABS[number];

// ─── Vol Regime ──────────────────────────────────────────────────────────────
type Regime = { label: string; color: string; bg: string; icon: React.ReactNode; desc: string };
function getRegime(ivRank: number): Regime {
  if (ivRank < 20) return { label: "Vol Compression", color: "#22d3ee", bg: "rgba(34,211,238,0.10)", icon: <Minus className="w-4 h-4" />, desc: "IV historically low — options cheap" };
  if (ivRank < 50) return { label: "Normal", color: "hsl(var(--foreground))", bg: "rgba(150,150,150,0.10)", icon: <Activity className="w-4 h-4" />, desc: "IV in normal range" };
  if (ivRank < 75) return { label: "Elevated", color: "hsl(var(--amber))", bg: "rgba(251,191,36,0.12)", icon: <TrendingUp className="w-4 h-4" />, desc: "IV above average — premium selling edge" };
  return { label: "Spike", color: "hsl(var(--bear))", bg: "rgba(239,68,68,0.12)", icon: <Zap className="w-4 h-4" />, desc: "IV near 52-week high — sell premium aggressively" };
}

function getStrategy(ivRank: number): { label: string; detail: string; color: string } {
  if (ivRank < 30) return { label: "Buy Premium", detail: "Long options / debit spreads", color: "#22d3ee" };
  if (ivRank < 60) return { label: "Neutral / Spreads", detail: "Calendar spreads / diagonals", color: "hsl(var(--foreground-2))" };
  if (ivRank < 80) return { label: "Sell Premium", detail: "Credit spreads / covered calls", color: "hsl(var(--amber))" };
  return { label: "Iron Condors", detail: "Sell aggressively / iron condors", color: "hsl(var(--bear))" };
}

function ivRankColor(rank: number): string {
  if (rank < 20) return "#22d3ee";
  if (rank < 50) return "hsl(var(--foreground-2))";
  if (rank < 75) return "hsl(var(--amber))";
  return "hsl(var(--bear))";
}

// ─── Custom Crosshair Tooltip ─────────────────────────────────────────────────
function IVTooltip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl shadow-xl px-3 py-2.5 text-[11px] font-mono"
         style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(255,255,255,0.08)", minWidth: 160 }}>
      <div className="font-bold mb-1.5 text-[10px] uppercase tracking-wider" style={{ color: "hsl(var(--foreground-2))" }}>{label}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex justify-between gap-4">
          <span style={{ color: p.color }}>{p.name === "iv" ? "IV" : p.name === "hv_30d" ? "HV 30d" : p.name}</span>
          <span className="font-bold" style={{ color: "hsl(var(--foreground))" }}>{(p.value * 100).toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

function SkewTooltip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl shadow-xl px-3 py-2.5 text-[11px] font-mono"
         style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(255,255,255,0.08)", minWidth: 160 }}>
      <div className="font-bold mb-1.5 text-[10px] uppercase tracking-wider" style={{ color: "hsl(var(--foreground-2))" }}>Strike {label}</div>
      {payload.map((p) => (
        <div key={p.name} className="flex justify-between gap-4">
          <span style={{ color: p.color }}>{p.name === "call_iv" ? "Call IV" : "Put IV"}</span>
          <span className="font-bold" style={{ color: "hsl(var(--foreground))" }}>{(p.value * 100).toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
}

function TermTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl shadow-xl px-3 py-2.5 text-[11px] font-mono"
         style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(255,255,255,0.08)" }}>
      <div className="font-bold mb-1" style={{ color: "hsl(var(--foreground-2))" }}>{label}</div>
      <div className="font-bold" style={{ color: "hsl(var(--foreground))" }}>ATM IV: {(payload[0].value * 100).toFixed(1)}%</div>
    </div>
  );
}

// ─── Vol Regime Gauge ─────────────────────────────────────────────────────────
function RegimeGauge({ ivRank }: { ivRank: number }) {
  const regime = getRegime(ivRank);
  const pct = Math.min(ivRank, 100);
  return (
    <div className="panel-glow p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="section-label">Vol Regime</span>
        <span className="badge text-[10px] px-2 py-0.5 font-bold flex items-center gap-1.5"
              style={{ background: regime.bg, color: regime.color, border: `1px solid ${regime.color}30` }}>
          {regime.icon} {regime.label}
        </span>
      </div>
      {/* Gauge bar */}
      <div className="relative h-2.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.07)" }}>
        <div className="absolute inset-0 rounded-full" style={{
          background: "linear-gradient(90deg, #22d3ee 0%, hsl(var(--bull)) 30%, hsl(var(--amber)) 65%, hsl(var(--bear)) 100%)",
          opacity: 0.4,
        }} />
        <div className="absolute inset-y-0 left-0 rounded-full transition-all duration-700"
             style={{ width: `${pct}%`, background: regime.color, opacity: 0.9 }} />
        <div className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-white shadow transition-all duration-700"
             style={{ left: `calc(${pct}% - 6px)`, background: regime.color }} />
      </div>
      <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider" style={{ color: "hsl(var(--foreground-2))" }}>
        <span>Compression</span><span>Normal</span><span>Elevated</span><span>Spike</span>
      </div>
      <p className="text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>{regime.desc}</p>
    </div>
  );
}

// ─── Quick Stats Row ──────────────────────────────────────────────────────────
function QuickStats({ data }: { data: VolLabData }) {
  const strategy = getStrategy(data.iv_rank);
  const richness = data.iv_hv_spread > 0.05 ? "Rich" : data.iv_hv_spread > 0 ? "Fair" : "Cheap";
  const richnessColor = richness === "Rich" ? "hsl(var(--bear))" : richness === "Fair" ? "hsl(var(--amber))" : "#22d3ee";
  return (
    <div className="panel-glow p-4 flex flex-wrap items-center gap-4">
      <div className="flex flex-col gap-0.5">
        <span className="section-label">IV Percentile</span>
        <span className="text-[22px] font-black tabular-nums" style={{ color: ivRankColor(data.iv_rank), letterSpacing: "-0.03em" }}>
          {data.iv_rank.toFixed(0)}<span className="text-[13px] font-bold ml-0.5">%ile</span>
        </span>
      </div>
      <div className="w-px h-10 self-center" style={{ background: "rgba(255,255,255,0.08)" }} />
      <div className="flex flex-col gap-0.5">
        <span className="section-label">Premium Richness</span>
        <span className="badge text-[12px] font-bold px-3 py-1" style={{ background: `${richnessColor}18`, color: richnessColor, border: `1px solid ${richnessColor}30` }}>
          {richness}
        </span>
      </div>
      <div className="w-px h-10 self-center" style={{ background: "rgba(255,255,255,0.08)" }} />
      <div className="flex flex-col gap-0.5">
        <span className="section-label">Best Strategy</span>
        <span className="text-[13px] font-bold" style={{ color: strategy.color }}>{strategy.label}</span>
        <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>{strategy.detail}</span>
      </div>
      <div className="w-px h-10 self-center" style={{ background: "rgba(255,255,255,0.08)" }} />
      <div className="flex flex-col gap-0.5">
        <span className="section-label">IV/HV Spread</span>
        <span className="text-[18px] font-black tabular-nums" style={{
          color: data.iv_hv_spread > 0 ? "hsl(var(--bear))" : "#22d3ee",
          letterSpacing: "-0.03em"
        }}>
          {data.iv_hv_spread > 0 ? "+" : ""}{(data.iv_hv_spread * 100).toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

// ─── KPI Grid ─────────────────────────────────────────────────────────────────
function KPI({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="p-4 rounded-2xl flex flex-col gap-1.5"
         style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(255,255,255,0.07)" }}>
      <span className="section-label">{label}</span>
      <span className="text-[20px] font-black tabular-nums tracking-tight"
            style={{ color: color ?? "hsl(var(--foreground))", letterSpacing: "-0.03em" }}>
        {value}
      </span>
      {sub && <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>{sub}</span>}
    </div>
  );
}

// ─── IV History Chart ─────────────────────────────────────────────────────────
function IVHistory({ data }: { data: VolLabData }) {
  const hist = data.iv_history;
  const ivs = hist.map((d) => d.iv);
  const ivMin = Math.min(...ivs);
  const ivMax = Math.max(...ivs);
  const ivRange = ivMax - ivMin;
  const rankLow = ivMin + ivRange * 0.25;
  const rankHigh = ivMin + ivRange * 0.75;
  const current = hist[hist.length - 1];

  return (
    <div>
      <div className="flex items-center gap-4 mb-3 flex-wrap">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: "#6366f1" }}>
          <span className="inline-block w-5 h-0.5 rounded" style={{ background: "#6366f1" }} /> IV
        </span>
        <span className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: "hsl(var(--bull))" }}>
          <span className="inline-block w-5 border-t-2 border-dashed" style={{ borderColor: "hsl(var(--bull))" }} /> HV 30d
        </span>
        <span className="flex items-center gap-1.5 text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>
          <span className="inline-block w-4 h-3 rounded-sm opacity-40" style={{ background: "#6366f1" }} /> IV Rank Band
        </span>
        {current && (
          <span className="badge badge-muted text-[10px] ml-auto">
            Current IV: {(current.iv * 100).toFixed(1)}%
          </span>
        )}
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <ComposedChart data={hist} margin={{ top: 8, right: 20, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="ivGrad2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#6366f1" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
            </linearGradient>
          </defs>
          <ReferenceArea y1={rankLow} y2={rankHigh} fill="#6366f1" fillOpacity={0.06} />
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--foreground-2))" }}
                 tickFormatter={(v) => v.slice(5)} interval={9} />
          <YAxis tick={{ fontSize: 10, fill: "hsl(var(--foreground-2))" }}
                 tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
          <Tooltip content={<IVTooltip />} />
          {current && (
            <ReferenceLine x={current.date} stroke="rgba(255,255,255,0.25)" strokeDasharray="4 3"
                           label={{ value: "NOW", position: "top", fontSize: 9, fill: "hsl(var(--foreground-2))" }} />
          )}
          <Area type="monotone" dataKey="iv" stroke="#6366f1" fill="url(#ivGrad2)" strokeWidth={2} dot={false} name="iv" />
          <Line type="monotone" dataKey="hv_30d" stroke="hsl(var(--bull))" strokeWidth={1.5}
                dot={false} strokeDasharray="5 3" name="hv_30d" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Skew Chart ───────────────────────────────────────────────────────────────
function Skew({ data }: { data: VolLabData }) {
  const skew = data.skew;
  const atm = skew[Math.floor(skew.length / 2)];
  const putIVs = skew.map((s) => s.put_iv);
  const callIVs = skew.map((s) => s.call_iv);
  const putSkew = atm ? (putIVs[0] - atm.put_iv) * 100 : 0;
  const callSkew = atm ? (callIVs[callIVs.length - 1] - atm.call_iv) * 100 : 0;

  return (
    <div>
      <div className="flex items-center gap-4 mb-3 flex-wrap">
        <span className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: "hsl(var(--bull))" }}>
          <span className="inline-block w-5 h-0.5 rounded" style={{ background: "hsl(var(--bull))" }} /> Call IV
        </span>
        <span className="flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: "hsl(var(--bear))" }}>
          <span className="inline-block w-5 h-0.5 rounded" style={{ background: "hsl(var(--bear))" }} /> Put IV
        </span>
        <span className="badge text-[10px] px-2 py-0.5 ml-auto" style={{ background: "rgba(34,211,238,0.10)", color: "#22d3ee", border: "1px solid rgba(34,211,238,0.2)" }}>
          Smile
        </span>
        {atm && (
          <span className="badge-muted badge text-[10px] px-2 py-0.5">
            ATM @ {atm.strike}
          </span>
        )}
        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg"
              style={{ background: "rgba(239,68,68,0.10)", color: "hsl(var(--bear))", border: "1px solid rgba(239,68,68,0.15)" }}>
          Put skew +{putSkew.toFixed(1)}%
        </span>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={skew} margin={{ top: 8, right: 20, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="strike" tick={{ fontSize: 10, fill: "hsl(var(--foreground-2))" }} />
          <YAxis tick={{ fontSize: 10, fill: "hsl(var(--foreground-2))" }}
                 tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
          <Tooltip content={<SkewTooltip />} />
          {atm && (
            <ReferenceLine x={atm.strike} stroke="rgba(255,255,255,0.3)" strokeDasharray="4 3"
                           label={{ value: "ATM", position: "top", fontSize: 9, fill: "#22d3ee" }} />
          )}
          <Line type="monotone" dataKey="call_iv" stroke="hsl(var(--bull))" strokeWidth={2} dot={false} name="call_iv" />
          <Line type="monotone" dataKey="put_iv" stroke="hsl(var(--bear))" strokeWidth={2} dot={false} name="put_iv" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Term Structure Chart ─────────────────────────────────────────────────────
function TermStructure({ data }: { data: VolLabData }) {
  const ts = data.term_structure;
  const isContango = ts.length > 1 && ts[ts.length - 1].atm_iv > ts[0].atm_iv;
  const nearest = ts[0];

  return (
    <div>
      <div className="flex items-center gap-3 mb-3 flex-wrap">
        <span className={cn("badge text-[10px] px-2 py-0.5 font-bold")}
              style={{
                background: isContango ? "rgba(251,191,36,0.12)" : "rgba(34,211,238,0.10)",
                color: isContango ? "hsl(var(--amber))" : "#22d3ee",
                border: `1px solid ${isContango ? "rgba(251,191,36,0.25)" : "rgba(34,211,238,0.2)"}`,
              }}>
          {isContango ? "↑ Contango" : "↓ Backwardation"}
        </span>
        {nearest && (
          <span className="badge badge-muted text-[10px] px-2 py-0.5">
            Nearest: {nearest.expiry}
          </span>
        )}
        <span className="text-[10px] ml-auto" style={{ color: "hsl(var(--foreground-2))" }}>
          {isContango ? "Near-term vol cheaper than long-term" : "Near-term vol elevated — event risk"}
        </span>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={ts} margin={{ top: 8, right: 20, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="expiry" tick={{ fontSize: 10, fill: "hsl(var(--foreground-2))" }} />
          <YAxis tick={{ fontSize: 10, fill: "hsl(var(--foreground-2))" }}
                 tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
          <Tooltip content={<TermTooltip />} />
          <Bar dataKey="atm_iv" radius={[4, 4, 0, 0]} name="atm_iv">
            {ts.map((entry, i) => (
              <Cell key={i}
                    fill={i === 0 ? "#6366f1" : "hsl(var(--foreground-2))"}
                    opacity={i === 0 ? 0.9 : 0.45} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Multi-Ticker IV Rank Comparison ─────────────────────────────────────────
function MultiTickerComparison({ activeTicker, onSelect }: { activeTicker: string; onSelect: (t: string) => void }) {
  const queries = QUICK_TICKERS.map((t) => ({
    ticker: t,
    query: useQuery({
      queryKey: ["terminal", "volatility", t],
      queryFn: () => terminalApi.volatility(t),
      staleTime: 300_000,
    }),
  }));

  const ready = queries.filter((q) => q.query.data).map((q) => ({
    ticker: q.ticker,
    iv_rank: q.query.data!.iv_rank,
    current_iv: q.query.data!.current_iv,
  })).sort((a, b) => b.iv_rank - a.iv_rank);

  if (!ready.length) return (
    <div className="panel-glow p-5">
      <span className="section-label mb-3 block">Multi-Ticker IV Rank</span>
      <div className="text-[12px]" style={{ color: "hsl(var(--foreground-2))" }}>Loading comparisons…</div>
    </div>
  );

  return (
    <div className="panel-glow p-5">
      <div className="flex items-center justify-between mb-4">
        <span className="section-label">Multi-Ticker IV Rank</span>
        <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>Click to switch</span>
      </div>
      <div className="flex flex-col gap-2">
        {ready.map(({ ticker, iv_rank, current_iv }) => {
          const color = ivRankColor(iv_rank);
          const isActive = ticker === activeTicker;
          return (
            <button key={ticker} onClick={() => onSelect(ticker)}
                    className="flex items-center gap-3 w-full text-left rounded-xl px-3 py-2 transition-all"
                    style={{
                      background: isActive ? "rgba(99,102,241,0.12)" : "transparent",
                      border: `1px solid ${isActive ? "rgba(99,102,241,0.25)" : "transparent"}`,
                    }}>
              <span className="w-10 text-[11px] font-bold font-mono shrink-0"
                    style={{ color: isActive ? "#6366f1" : "hsl(var(--foreground))" }}>{ticker}</span>
              <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.07)" }}>
                <div className="h-full rounded-full transition-all duration-700"
                     style={{ width: `${iv_rank}%`, background: color }} />
              </div>
              <span className="w-12 text-right text-[11px] font-bold tabular-nums font-mono" style={{ color }}>
                {iv_rank.toFixed(0)}%
              </span>
              <span className="w-12 text-right text-[10px] tabular-nums" style={{ color: "hsl(var(--foreground-2))" }}>
                {(current_iv * 100).toFixed(1)}%
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Strategy Panel ───────────────────────────────────────────────────────────
function StrategyPanel({ ivRank }: { ivRank: number }) {
  const strategy = getStrategy(ivRank);
  const steps = [
    { range: "< 30", label: "Buy Premium", detail: "Long calls/puts, debit spreads", color: "#22d3ee", active: ivRank < 30 },
    { range: "30–60", label: "Neutral / Spreads", detail: "Calendar, diagonal, butterfly", color: "hsl(var(--foreground-2))", active: ivRank >= 30 && ivRank < 60 },
    { range: "60–80", label: "Sell Premium", detail: "Credit spreads, covered calls, cash-secured puts", color: "hsl(var(--amber))", active: ivRank >= 60 && ivRank < 80 },
    { range: "> 80", label: "Iron Condors", detail: "Short strangles, iron condors, jade lizards", color: "hsl(var(--bear))", active: ivRank >= 80 },
  ];

  return (
    <div className="panel-glow p-5">
      <div className="flex items-center justify-between mb-4">
        <span className="section-label">Strategy Recommendation</span>
        <Target className="w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} />
      </div>
      <div className="flex flex-col gap-2">
        {steps.map((s) => (
          <div key={s.range}
               className="rounded-xl px-3 py-2.5 transition-all"
               style={{
                 background: s.active ? `${s.color}15` : "rgba(255,255,255,0.025)",
                 border: `1px solid ${s.active ? `${s.color}35` : "rgba(255,255,255,0.05)"}`,
               }}>
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-[11px] font-bold" style={{ color: s.active ? s.color : "hsl(var(--foreground-2))" }}>
                {s.label}
              </span>
              <span className="text-[9px] font-mono" style={{ color: "hsl(var(--foreground-2))" }}>IV Rank {s.range}</span>
            </div>
            {s.active && (
              <p className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>{s.detail}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Ticker Pill ──────────────────────────────────────────────────────────────
function TickerPill({ ticker, active, rank, iv, onClick, index }: {
  ticker: string; active: boolean; rank?: number; iv?: number; onClick: () => void; index: number;
}) {
  const color = rank !== undefined ? ivRankColor(rank) : "hsl(var(--foreground-2))";
  return (
    <button onClick={onClick}
            className="flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl transition-all relative"
            style={{
              background: active ? "rgba(99,102,241,0.15)" : "hsl(var(--surface-0))",
              border: `1px solid ${active ? "rgba(99,102,241,0.35)" : "rgba(255,255,255,0.07)"}`,
              minWidth: 62,
            }}>
      <span className="absolute -top-2 -left-1 text-[8px] font-bold rounded px-1"
            style={{ background: "hsl(var(--surface-0))", color: "hsl(var(--foreground-2))", border: "1px solid rgba(255,255,255,0.08)" }}>
        {index + 1}
      </span>
      <span className="text-[12px] font-bold font-mono" style={{ color: active ? "#6366f1" : "hsl(var(--foreground))" }}>
        {ticker}
      </span>
      {rank !== undefined ? (
        <span className="text-[9px] font-bold tabular-nums" style={{ color }}>{rank.toFixed(0)}%ile</span>
      ) : (
        <span className="text-[9px]" style={{ color: "hsl(var(--foreground-2))" }}>—</span>
      )}
      {iv !== undefined && (
        <span className="text-[8px] tabular-nums" style={{ color: "hsl(var(--foreground-2))" }}>{(iv * 100).toFixed(0)}%</span>
      )}
    </button>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function VolatilityPage() {
  const [ticker, setTicker] = useState(DEFAULT_TICKER);
  const [input, setInput] = useState("");
  const [tab, setTab] = useState<Tab>("IV History");

  const { data, isLoading } = useQuery({
    queryKey: ["terminal", "volatility", ticker],
    queryFn: () => terminalApi.volatility(ticker),
    staleTime: 300_000,
  });

  // Prefetch all quick tickers
  const tickerQueries = QUICK_TICKERS.map((t) => ({
    ticker: t,
    data: useQuery({
      queryKey: ["terminal", "volatility", t],
      queryFn: () => terminalApi.volatility(t),
      staleTime: 300_000,
    }).data,
  }));

  // Keyboard shortcuts 1-8 to switch tickers
  const handleKey = useCallback((e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) return;
    const n = parseInt(e.key);
    if (n >= 1 && n <= QUICK_TICKERS.length) {
      setTicker(QUICK_TICKERS[n - 1]);
    }
  }, []);

  useEffect(() => {
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [handleKey]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const t = input.trim().toUpperCase();
    if (t) { setTicker(t); setInput(""); }
  };

  const ivColor = data ? ivRankColor(data.iv_rank) : undefined;

  return (
    <div className="flex flex-col h-full overflow-auto" style={{ background: "hsl(var(--bg))" }}>
      <Topbar title="Volatility Lab" />

      <main className="flex-1 p-6 flex flex-col gap-5">
        {/* Ticker selector */}
        <div className="flex items-center gap-3 flex-wrap">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} />
              <input
                value={input}
                onChange={(e) => setInput(e.target.value.toUpperCase())}
                placeholder="Ticker…"
                className="pl-8 pr-3 py-2 text-[13px] font-mono rounded-xl outline-none"
                style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(255,255,255,0.09)", width: 130, color: "hsl(var(--foreground))" }}
              />
            </div>
            <button type="submit"
                    className="px-4 py-2 rounded-xl text-[12px] font-bold text-white"
                    style={{ background: "hsl(var(--accent))" }}>
              Load
            </button>
          </form>
          <div className="flex gap-2 flex-wrap">
            {QUICK_TICKERS.map((t, i) => {
              const td = tickerQueries.find((q) => q.ticker === t)?.data;
              return (
                <TickerPill key={t} ticker={t} active={ticker === t}
                            rank={td?.iv_rank} iv={td?.current_iv}
                            onClick={() => setTicker(t)} index={i} />
              );
            })}
          </div>
          <span className="text-[10px] ml-auto hidden lg:block" style={{ color: "hsl(var(--foreground-2))" }}>
            Press 1–8 to switch tickers
          </span>
        </div>

        {isLoading || !data ? (
          <div className="flex items-center justify-center h-64">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin"
                   style={{ borderColor: "#6366f1", borderTopColor: "transparent" }} />
              <span className="text-[13px]" style={{ color: "hsl(var(--foreground-2))" }}>Loading {ticker}…</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Top row: Regime Gauge + Quick Stats */}
            <div className="grid grid-cols-12 gap-4">
              <div className="col-span-12 md:col-span-4">
                <RegimeGauge ivRank={data.iv_rank} />
              </div>
              <div className="col-span-12 md:col-span-8">
                <QuickStats data={data} />
              </div>
            </div>

            {/* KPI row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
              <KPI label="IV Rank" value={`${data.iv_rank.toFixed(0)}%ile`} sub="52-week percentile" color={ivColor} />
              <KPI label="Current IV" value={`${(data.current_iv * 100).toFixed(1)}%`} />
              <KPI label="HV 10d" value={`${(data.hv_10d * 100).toFixed(1)}%`} />
              <KPI label="HV 30d" value={`${(data.hv_30d * 100).toFixed(1)}%`} />
              <KPI label="HV 60d" value={`${(data.hv_60d * 100).toFixed(1)}%`} />
              <KPI label="IV/HV Spread"
                   value={`${data.iv_hv_spread > 0 ? "+" : ""}${(data.iv_hv_spread * 100).toFixed(1)}%`}
                   color={data.iv_hv_spread > 0 ? "hsl(var(--bear))" : "#22d3ee"}
                   sub={data.iv_hv_spread > 0 ? "Premium selling edge" : "IV cheap vs HV"} />
            </div>

            {/* Main chart + right column */}
            <div className="grid grid-cols-12 gap-4">
              {/* Chart panel */}
              <div className="col-span-12 xl:col-span-8 panel-glow overflow-hidden">
                <div className="panel-header">
                  <div className="flex items-center gap-3">
                    <BarChart2 className="w-4 h-4" style={{ color: "hsl(var(--foreground-2))" }} />
                    <span className="text-[13px] font-semibold">{ticker} — Volatility Analysis</span>
                  </div>
                  <div className="flex gap-1">
                    {TABS.map((t) => (
                      <button key={t} onClick={() => setTab(t)}
                              className="px-3 py-1 text-[11px] font-semibold rounded-lg transition-all"
                              style={{
                                background: tab === t ? "rgba(99,102,241,0.18)" : "transparent",
                                color: tab === t ? "#6366f1" : "hsl(var(--foreground-2))",
                                border: tab === t ? "1px solid rgba(99,102,241,0.3)" : "1px solid transparent",
                              }}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="p-5">
                  {tab === "IV History" && <IVHistory data={data} />}
                  {tab === "Skew" && <Skew data={data} />}
                  {tab === "Term Structure" && <TermStructure data={data} />}
                </div>
              </div>

              {/* Right column */}
              <div className="col-span-12 xl:col-span-4 flex flex-col gap-4">
                <StrategyPanel ivRank={data.iv_rank} />
              </div>
            </div>

            {/* Multi-ticker comparison */}
            <MultiTickerComparison activeTicker={ticker} onSelect={setTicker} />
          </div>
        )}
      </main>
    </div>
  );
}
