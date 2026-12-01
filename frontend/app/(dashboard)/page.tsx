"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight, ArrowUpRight, Bell, Plus, RefreshCw,
  TrendingUp, TrendingDown, ShieldAlert, Activity, BarChart2,
  ChevronRight, Zap, Target, Crosshair, Gauge, BookOpen,
  X, AlertTriangle, CheckCircle, TrendingDown as TrendDown,
  Flame, Eye, Clock,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import { toast } from "sonner";
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar,
  ResponsiveContainer, XAxis, YAxis, Tooltip, ReferenceLine,
} from "recharts";
import { ScoreRing } from "@/components/common/score-ring";
import {
  cn, formatPrice, formatPct, formatStrategy,
  directionBadgeClass, pnlColor, formatGreek, timeAgo,
} from "@/lib/utils/index";
import { recommendationsApi } from "@/lib/api/recommendations";
import { portfolioApi } from "@/lib/api/portfolio";
import { journalApi } from "@/lib/api/journal";
import { marketApi, type MarketRegime } from "@/lib/api/market";
import { terminalApi } from "@/lib/api/terminal";
import { useWatchlistStore } from "@/lib/stores";
import type { Recommendation, PortfolioSummary, JournalStats } from "@/lib/types";

/* ─── Skeleton ────────────────────────────────────────────────────────────── */
function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("rounded-lg animate-pulse", className)}
      style={{ background: "rgba(0,0,0,0.07)" }}
    />
  );
}

/* ─── Animated Number ─────────────────────────────────────────────────────── */
function AnimatedNumber({ value, className }: { value: string | number; className?: string }) {
  const [display, setDisplay] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current !== value) { prev.current = value; setDisplay(value); }
  }, [value]);
  return <span className={cn("animate-num-tick tabular-nums", className)}>{display}</span>;
}

/* ─── Tooltip chip ─────────────────────────────────────────────────────────── */
function TooltipChip({ tip, children }: { tip: string; children: React.ReactNode }) {
  const [show, setShow] = useState(false);
  return (
    <div
      className="relative"
      onMouseEnter={() => setShow(true)}
      onMouseLeave={() => setShow(false)}
    >
      {children}
      {show && (
        <div
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap z-50 pointer-events-none"
          style={{
            background: "hsl(var(--surface-0))",
            border: "1px solid rgba(0,0,0,0.12)",
            boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
            color: "hsl(var(--foreground))",
          }}
        >
          {tip}
          <div
            className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 rotate-45"
            style={{ background: "hsl(var(--surface-0))", borderRight: "1px solid rgba(0,0,0,0.12)", borderBottom: "1px solid rgba(0,0,0,0.12)", marginTop: -5 }}
          />
        </div>
      )}
    </div>
  );
}

/* ─── Metric Chip ─────────────────────────────────────────────────────────── */
function MetricChip({ label, value, sub, valueClass, trend, onClick, tooltip }: {
  label: string; value: string | number; sub?: string;
  valueClass?: string; trend?: "up" | "down" | null;
  onClick?: () => void; tooltip?: string;
}) {
  const inner = (
    <button
      onClick={onClick}
      className="stat-chip flex-1 min-w-[120px] text-left group transition-all duration-200 hover:scale-[1.02]"
      style={{ cursor: onClick ? "pointer" : "default" }}
    >
      <span className="text-label">{label}</span>
      <div className="flex items-end gap-2 mt-1">
        <span className={cn("text-[22px] font-bold leading-none tracking-tight tabular-nums", valueClass ?? "text-[hsl(var(--foreground))]")}>
          <AnimatedNumber value={value} />
        </span>
        {trend && (
          <span className={cn("mb-0.5", trend === "up" ? "text-[hsl(var(--bull))]" : "text-[hsl(var(--bear))]")}>
            {trend === "up" ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
          </span>
        )}
      </div>
      {sub && <span className="text-micro mt-0.5 block">{sub}</span>}
    </button>
  );
  return tooltip ? <TooltipChip tip={tooltip}>{inner}</TooltipChip> : inner;
}

/* ─── REGIME META ─────────────────────────────────────────────────────────── */
const REGIME_META: Record<string, { color: string; bg: string; border: string; glow: string; icon: string; gradient: string }> = {
  TRENDING_BULL: { color: "hsl(var(--bull))", bg: "rgba(48,209,88,0.06)", border: "rgba(48,209,88,0.22)", glow: "0 0 40px rgba(48,209,88,0.12)", icon: "↑", gradient: "linear-gradient(90deg,rgba(48,209,88,0.12),transparent)" },
  TRENDING_BEAR: { color: "hsl(var(--bear))", bg: "rgba(255,69,58,0.06)", border: "rgba(255,69,58,0.22)", glow: "0 0 40px rgba(255,69,58,0.12)", icon: "↓", gradient: "linear-gradient(90deg,rgba(255,69,58,0.12),transparent)" },
  HIGH_VOL:      { color: "hsl(211 100% 44%)", bg: "rgba(10,132,255,0.06)", border: "rgba(10,132,255,0.22)", glow: "0 0 40px rgba(10,132,255,0.12)", icon: "⚡", gradient: "linear-gradient(90deg,rgba(10,132,255,0.12),transparent)" },
  RANGE_BOUND:   { color: "hsl(var(--amber))", bg: "rgba(255,214,10,0.06)", border: "rgba(255,214,10,0.22)", glow: "0 0 28px rgba(255,214,10,0.08)", icon: "⇔", gradient: "linear-gradient(90deg,rgba(255,214,10,0.10),transparent)" },
  MIXED:         { color: "hsl(var(--foreground-2))", bg: "rgba(0,0,0,0.03)", border: "rgba(0,0,0,0.10)", glow: "none", icon: "~", gradient: "transparent" },
};

/* ─── Market Regime Banner ─────────────────────────────────────────────────── */
function RegimeBanner({ regime, isLoading }: { regime?: MarketRegime; isLoading: boolean }) {
  if (isLoading) return (
    <div className="mb-4 rounded-2xl overflow-hidden" style={{ border: "1px solid rgba(0,0,0,0.08)" }}>
      <div className="p-4 flex items-center gap-4">
        <Skeleton className="w-40 h-10" />
        <Skeleton className="flex-1 h-4" />
        <Skeleton className="w-24 h-6" />
      </div>
    </div>
  );
  if (!regime) return null;
  const meta = REGIME_META[regime.regime] ?? REGIME_META.MIXED;
  return (
    <div
      className="mb-4 rounded-2xl overflow-hidden relative"
      style={{ border: `1px solid ${meta.border}`, boxShadow: meta.glow, background: "hsl(var(--surface-0))" }}
    >
      {/* Gradient shimmer */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: meta.gradient }} />
      <div className="relative px-5 py-3.5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        {/* Regime pill */}
        <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl shrink-0" style={{ background: meta.bg, border: `1px solid ${meta.border}` }}>
          <span className="text-[18px] font-black" style={{ color: meta.color }}>{meta.icon}</span>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: meta.color }}>Market Regime</p>
            <p className="text-[14px] font-black tracking-tight" style={{ color: meta.color }}>{regime.label}</p>
          </div>
          <div className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums" style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.border}` }}>
            {regime.confidence.toFixed(0)}%
          </div>
        </div>

        {/* Bull/Bear bar */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex flex-col gap-1 min-w-0">
            <p className="text-[12px] font-medium leading-snug truncate" style={{ color: "hsl(var(--foreground))" }}>{regime.description}</p>
            <p className="text-[11px] font-semibold" style={{ color: meta.color }}>↳ {regime.strategy_suggestion}</p>
          </div>
        </div>

        <div className="flex items-center gap-5 ml-auto shrink-0">
          {/* Bull/Bear ratio visual */}
          <div className="flex flex-col gap-1.5 items-end">
            <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Bull / Bear</p>
            <div className="flex items-center gap-1.5">
              <span className="text-[12px] font-bold tabular-nums" style={{ color: "hsl(var(--bull))" }}>{regime.bull_pct.toFixed(0)}%</span>
              <div className="flex items-center h-1.5 w-16 rounded-full overflow-hidden" style={{ background: "rgba(255,69,58,0.3)" }}>
                <div className="h-full rounded-full" style={{ width: `${regime.bull_pct}%`, background: "hsl(var(--bull))" }} />
              </div>
              <span className="text-[12px] font-bold tabular-nums" style={{ color: "hsl(var(--bear))" }}>{regime.bear_pct.toFixed(0)}%</span>
            </div>
          </div>

          {/* Signal count */}
          <div className="flex flex-col items-center gap-0.5">
            <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Signals</p>
            <span className="text-[18px] font-black tabular-nums" style={{ color: meta.color }}>{regime.signal_count}</span>
          </div>

          {/* IV / Technical */}
          <div className="flex flex-col gap-0.5 items-end hidden md:flex">
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>IV Score</span>
              <span className="text-[12px] font-bold tabular-nums">{(regime.avg_iv_score * 100).toFixed(0)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Tech</span>
              <span className="text-[12px] font-bold tabular-nums">{(regime.avg_technical_score * 100).toFixed(0)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Macro Pulse Row ─────────────────────────────────────────────────────── */
function MacroPulse({ isLoading, vix, spy, riskFreeRate }: { isLoading: boolean; vix?: number; spy?: number; riskFreeRate?: number }) {
  const vixLevel = vix
    ? vix > 30 ? { label: "FEAR", color: "hsl(var(--bear))", bg: "rgba(255,69,58,0.1)" }
    : vix > 20 ? { label: "ELEVATED", color: "hsl(var(--amber))", bg: "rgba(255,214,10,0.08)" }
    : { label: "CALM", color: "hsl(var(--bull))", bg: "rgba(48,209,88,0.08)" }
    : null;

  return (
    <div className="flex items-center gap-3 mb-5 overflow-x-auto pb-1">
      {/* VIX */}
      {isLoading ? (
        <Skeleton className="h-12 w-36 rounded-xl" />
      ) : (
        <TooltipChip tip="CBOE Volatility Index — fear gauge of the market">
          <div
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl shrink-0 cursor-default transition-all duration-200 hover:scale-[1.02]"
            style={{ background: vixLevel?.bg ?? "rgba(0,0,0,0.04)", border: "1px solid rgba(0,0,0,0.08)" }}
          >
            <Gauge className="w-4 h-4 shrink-0" style={{ color: vixLevel?.color ?? "hsl(var(--foreground-2))" }} />
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>VIX</p>
              <div className="flex items-center gap-2">
                <span className="text-[16px] font-black tabular-nums" style={{ color: vixLevel?.color ?? "hsl(var(--foreground))" }}>
                  {vix?.toFixed(1) ?? "—"}
                </span>
                {vixLevel && (
                  <span className="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-full" style={{ color: vixLevel.color, background: vixLevel.bg }}>
                    {vixLevel.label}
                  </span>
                )}
              </div>
            </div>
          </div>
        </TooltipChip>
      )}

      {/* SPY */}
      {isLoading ? (
        <Skeleton className="h-12 w-32 rounded-xl" />
      ) : (
        <TooltipChip tip="S&P 500 ETF spot price">
          <div
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl shrink-0 cursor-default transition-all duration-200 hover:scale-[1.02]"
            style={{ background: "rgba(10,132,255,0.06)", border: "1px solid rgba(10,132,255,0.12)" }}
          >
            <BarChart2 className="w-4 h-4 shrink-0" style={{ color: "hsl(var(--accent))" }} />
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>SPY</p>
              <span className="text-[16px] font-black tabular-nums" style={{ color: "hsl(var(--accent))" }}>
                ${spy?.toFixed(2) ?? "—"}
              </span>
            </div>
          </div>
        </TooltipChip>
      )}

      {/* Risk-free rate */}
      {isLoading ? (
        <Skeleton className="h-12 w-32 rounded-xl" />
      ) : (
        <TooltipChip tip="Current risk-free rate (Fed Funds / T-Bill proxy)">
          <div
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl shrink-0 cursor-default transition-all duration-200 hover:scale-[1.02]"
            style={{ background: "rgba(0,0,0,0.04)", border: "1px solid rgba(0,0,0,0.08)" }}
          >
            <Activity className="w-4 h-4 shrink-0" style={{ color: "hsl(var(--foreground-2))" }} />
            <div>
              <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Risk-Free</p>
              <span className="text-[16px] font-black tabular-nums" style={{ color: "hsl(var(--foreground))" }}>
                {riskFreeRate != null ? `${(riskFreeRate * 100).toFixed(2)}%` : "—"}
              </span>
            </div>
          </div>
        </TooltipChip>
      )}

      {/* Market status */}
      <div
        className="flex items-center gap-2 px-4 py-2.5 rounded-xl shrink-0"
        style={{ background: "rgba(48,209,88,0.06)", border: "1px solid rgba(48,209,88,0.15)" }}
      >
        <span className="w-2 h-2 rounded-full bg-[hsl(var(--bull))] animate-live-dot" />
        <div>
          <p className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Market</p>
          <span className="text-[13px] font-bold" style={{ color: "hsl(var(--bull))" }}>
            {(() => {
              const now = new Date();
              const h = now.getUTCHours() - 5; // ET
              const d = now.getUTCDay();
              if (d === 0 || d === 6) return "Closed";
              if (h >= 9.5 && h < 16) return "Open";
              if (h >= 4 && h < 9.5) return "Pre-Mkt";
              return "After-Hrs";
            })()}
          </span>
        </div>
      </div>

      <div className="ml-auto shrink-0 text-[11px] font-medium flex items-center gap-1.5" style={{ color: "hsl(var(--foreground-2))" }}>
        <Clock className="w-3 h-3" />
        {new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}
      </div>
    </div>
  );
}

/* ─── Payoff Diagram ─────────────────────────────────────────────────────── */
function PayoffDiagram({ rec }: { rec: Recommendation }) {
  const maxGain = rec.max_gain_usd ?? 200;
  const maxLoss = Math.abs(rec.max_loss_usd ?? -100);
  const isBull = rec.direction?.toLowerCase() === "bullish";

  // Simple synthetic payoff: 21 points from -10% to +10% move
  const data = Array.from({ length: 21 }, (_, i) => {
    const move = (i - 10) / 100; // -10% to +10%
    let pnl: number;
    if (isBull) {
      pnl = move > 0 ? Math.min(maxGain, maxGain * (move / 0.08)) : Math.max(-maxLoss, -maxLoss * (-move / 0.05));
    } else {
      pnl = move < 0 ? Math.min(maxGain, maxGain * (-move / 0.08)) : Math.max(-maxLoss, -maxLoss * (move / 0.05));
    }
    return { move: `${move > 0 ? "+" : ""}${(move * 100).toFixed(0)}%`, pnl: Math.round(pnl) };
  });

  return (
    <div className="w-full" style={{ height: 80 }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="payoffGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={isBull ? "hsl(var(--bull))" : "hsl(var(--bear))"} stopOpacity={0.3} />
              <stop offset="95%" stopColor={isBull ? "hsl(var(--bull))" : "hsl(var(--bear))"} stopOpacity={0} />
            </linearGradient>
          </defs>
          <ReferenceLine y={0} stroke="rgba(0,0,0,0.15)" strokeDasharray="3 3" />
          <Area
            type="monotone"
            dataKey="pnl"
            stroke={isBull ? "hsl(var(--bull))" : "hsl(var(--bear))"}
            strokeWidth={1.5}
            fill="url(#payoffGrad)"
            dot={false}
          />
          <Tooltip
            contentStyle={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(0,0,0,0.1)", borderRadius: 8, fontSize: 11, padding: "4px 8px" }}
            formatter={(v: number) => [`$${v > 0 ? "+" : ""}${v}`, "P&L"]}
            labelFormatter={(l) => `Move: ${l}`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ─── Factor Bars ─────────────────────────────────────────────────────────── */
function FactorBars({ rec }: { rec: Recommendation }) {
  // Use typed factor_scores array if available, else synthesize from rec scalar scores
  const factorScores = rec.factor_scores?.length
    ? rec.factor_scores.slice(0, 4).map((fs) => ({ label: fs.label ?? fs.factor_name, score: (fs.normalized_score ?? fs.weighted_score ?? 0) * 100 }))
    : [
        { label: "Technical", score: rec.technical_score ?? rec.confidence_score * 0.9 },
        { label: "IV / Volatility", score: rec.iv_score ?? rec.confidence_score * 0.7 },
        { label: "HV/IV", score: rec.hv_iv_score ?? rec.confidence_score * 0.85 },
        { label: "Risk/Reward", score: rec.max_gain_usd && rec.max_loss_usd ? Math.min(100, (rec.max_gain_usd / Math.abs(rec.max_loss_usd)) * 33) : 60 },
      ];

  return (
    <div className="space-y-2">
      {factorScores.map(({ label, score }) => {
        const s = Math.min(100, Math.max(0, score));
        const color = s >= 70 ? "hsl(var(--bull))" : s >= 45 ? "hsl(var(--amber))" : "hsl(var(--bear))";
        return (
          <div key={label} className="flex items-center gap-3">
            <span className="text-[10px] font-semibold w-28 shrink-0" style={{ color: "hsl(var(--foreground-2))" }}>{label}</span>
            <div className="flex-1 h-1.5 rounded-full" style={{ background: "rgba(0,0,0,0.08)" }}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${s}%`, background: color }} />
            </div>
            <span className="text-[11px] font-bold tabular-nums w-8 text-right" style={{ color }}>{s.toFixed(0)}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Top Signal Card ─────────────────────────────────────────────────────── */
function TopSignalCard({ rec, isLoading }: { rec: Recommendation | null; isLoading: boolean }) {
  if (isLoading) return (
    <div className="panel-glow overflow-hidden col-span-12 lg:col-span-8">
      <div className="panel-header"><Skeleton className="w-28 h-4" /><Skeleton className="w-20 h-3" /></div>
      <div className="p-6 space-y-4">
        <div className="flex gap-6"><Skeleton className="w-20 h-16" /><div className="flex-1 space-y-3"><Skeleton className="w-40 h-7" /><Skeleton className="w-full h-4" /><Skeleton className="w-3/4 h-4" /></div></div>
        <Skeleton className="w-full h-20" />
        <div className="flex gap-3"><Skeleton className="w-28 h-8" /><Skeleton className="w-20 h-8" /></div>
      </div>
    </div>
  );
  if (!rec) return (
    <div className="panel-glow overflow-hidden col-span-12 lg:col-span-8 flex flex-col items-center justify-center p-12 gap-4">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: "rgba(0,0,0,0.04)", border: "1px solid rgba(0,0,0,0.08)" }}>
        <Activity className="w-6 h-6" style={{ color: "hsl(var(--foreground-2))" }} />
      </div>
      <p className="text-[14px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>No signals yet</p>
      <p className="text-[13px] font-medium text-center" style={{ color: "hsl(var(--foreground-2))" }}>Add symbols to your watchlist and scan to generate signals</p>
    </div>
  );

  const scoreColor = rec.confidence_score >= 75 ? "hsl(var(--bull))" : rec.confidence_score >= 50 ? "hsl(var(--amber))" : "hsl(var(--bear))";
  const entryPrice = null; // not on Recommendation
  const targetPrice = rec.target_price;
  const stopPrice = rec.invalidation_price;

  return (
    <div className="panel-glow overflow-hidden col-span-12 lg:col-span-8 relative">
      {/* Directional glow */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: rec.direction?.toLowerCase() === "bullish"
          ? "linear-gradient(135deg, rgba(48,209,88,0.05) 0%, transparent 50%)"
          : rec.direction?.toLowerCase() === "bearish"
          ? "linear-gradient(135deg, rgba(255,69,58,0.05) 0%, transparent 50%)"
          : "transparent",
      }} />
      <div className="panel-header relative z-10">
        <div className="flex items-center gap-2">
          <Flame className="w-3.5 h-3.5" style={{ color: "hsl(var(--accent))" }} />
          <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Top Signal</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[hsl(var(--accent))] animate-live-dot" />
          <span className="text-[11px] font-medium" style={{ color: "hsl(var(--foreground-2))" }}>Auto-refresh 30s</span>
        </div>
      </div>

      <div className="p-5 relative z-10">
        {/* Top row: score + symbol + badges */}
        <div className="flex items-start gap-5 mb-4">
          <div className="shrink-0 flex flex-col items-center">
            <div className="text-[64px] font-black leading-none tabular-nums" style={{ color: scoreColor, letterSpacing: "-0.04em", textShadow: `0 0 40px ${scoreColor}44` }}>
              {rec.confidence_score.toFixed(0)}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-widest -mt-1" style={{ color: "hsl(var(--foreground-2))" }}>Score</div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2.5 mb-2 flex-wrap">
              <span className="text-[32px] font-black tracking-tight" style={{ letterSpacing: "-0.03em" }}>{rec.symbol}</span>
              <span className={cn("badge text-[10px] px-2.5 py-1", directionBadgeClass(rec.direction))}>{rec.direction}</span>
              <span className="badge badge-muted text-[10px] px-2.5 py-1">{formatStrategy(rec.strategy_type)}</span>
              <span className="text-[11px] font-medium ml-auto" style={{ color: "hsl(var(--foreground-2))" }}>{timeAgo(rec.created_at)}</span>
            </div>
            <p className="text-[13px] font-medium leading-relaxed line-clamp-2" style={{ color: "hsl(var(--foreground-2))" }}>
              {rec.explanation_json?.summary ?? "Analysis complete — review full details for trade setup."}
            </p>
          </div>
        </div>

        {/* Entry / Target / Stop row */}
        {(entryPrice || targetPrice || stopPrice) && (
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            {entryPrice && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(10,132,255,0.06)", border: "1px solid rgba(10,132,255,0.12)" }}>
                <Crosshair className="w-3.5 h-3.5" style={{ color: "hsl(var(--accent))" }} />
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Entry</div>
                  <div className="text-[13px] font-bold tabular-nums" style={{ color: "hsl(var(--accent))" }}>{formatPrice(entryPrice)}</div>
                </div>
              </div>
            )}
            {targetPrice && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(48,209,88,0.06)", border: "1px solid rgba(48,209,88,0.15)" }}>
                <Target className="w-3.5 h-3.5" style={{ color: "hsl(var(--bull))" }} />
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Target</div>
                  <div className="text-[13px] font-bold tabular-nums" style={{ color: "hsl(var(--bull))" }}>{formatPrice(targetPrice)}</div>
                </div>
              </div>
            )}
            {stopPrice && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(255,69,58,0.06)", border: "1px solid rgba(255,69,58,0.15)" }}>
                <ShieldAlert className="w-3.5 h-3.5" style={{ color: "hsl(var(--bear))" }} />
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Stop</div>
                  <div className="text-[13px] font-bold tabular-nums" style={{ color: "hsl(var(--bear))" }}>{formatPrice(stopPrice)}</div>
                </div>
              </div>
            )}
            {rec.max_gain_usd && rec.max_loss_usd && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl ml-auto" style={{ background: "rgba(0,0,0,0.04)", border: "1px solid rgba(0,0,0,0.08)" }}>
                <div className="text-right">
                  <div className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>R/R Ratio</div>
                  <div className="text-[13px] font-bold tabular-nums">
                    {(rec.max_gain_usd / Math.abs(rec.max_loss_usd)).toFixed(1)}x
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2-col: Payoff diagram + Factor bars */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div>
            <div className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "hsl(var(--foreground-2))" }}>Payoff Diagram</div>
            <PayoffDiagram rec={rec} />
          </div>
          <div>
            <div className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "hsl(var(--foreground-2))" }}>Factor Scores</div>
            <FactorBars rec={rec} />
          </div>
        </div>

        {/* P&L summary + CTA */}
        <div className="flex items-center gap-4 flex-wrap">
          {rec.max_gain_usd && (
            <div className="text-[13px] font-semibold" style={{ color: "hsl(var(--bull))" }}>
              Max +${rec.max_gain_usd.toFixed(0)}
            </div>
          )}
          {rec.max_loss_usd && (
            <div className="text-[13px] font-semibold" style={{ color: "hsl(var(--bear))" }}>
              Risk −${Math.abs(rec.max_loss_usd).toFixed(0)}
            </div>
          )}
          {rec.size_pct && (
            <div className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground-2))" }}>
              Size {rec.size_pct.toFixed(1)}%
            </div>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <Link href="/feed" className="btn-secondary text-[12px] h-9">All Signals</Link>
            <Link href={`/trade/${rec.id}`} className="btn-primary text-[12px] h-9">
              Full Analysis <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Today's Edge ────────────────────────────────────────────────────────── */
function TodaysEdge({ recs, isLoading }: { recs: Recommendation[]; isLoading: boolean }) {
  const router = useRouter();
  // Find best risk/reward
  const best = recs.reduce<Recommendation | null>((acc, r) => {
    if (!r.max_gain_usd || !r.max_loss_usd) return acc;
    const rr = r.max_gain_usd / Math.abs(r.max_loss_usd);
    if (!acc || !acc.max_gain_usd || !acc.max_loss_usd) return r;
    return rr > (acc.max_gain_usd / Math.abs(acc.max_loss_usd)) ? r : acc;
  }, null);

  if (isLoading) return <Skeleton className="h-24 w-full rounded-2xl" />;
  if (!best) return null;

  const rr = best.max_gain_usd && best.max_loss_usd
    ? (best.max_gain_usd / Math.abs(best.max_loss_usd)).toFixed(1)
    : null;

  return (
    <div
      className="panel-glow overflow-hidden mb-4 relative"
      style={{ borderColor: "rgba(255,214,10,0.25)", boxShadow: "0 0 32px rgba(255,214,10,0.08)" }}
    >
      <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(90deg, rgba(255,214,10,0.05) 0%, transparent 60%)" }} />
      <div className="relative p-4 flex items-center gap-5">
        <div className="flex items-center justify-center w-10 h-10 rounded-xl shrink-0" style={{ background: "rgba(255,214,10,0.12)", border: "1px solid rgba(255,214,10,0.25)" }}>
          <Zap className="w-5 h-5" style={{ color: "hsl(var(--amber))" }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--amber))" }}>Today's Edge</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "rgba(255,214,10,0.12)", color: "hsl(var(--amber))", border: "1px solid rgba(255,214,10,0.2)" }}>
              Best R/R
            </span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[15px] font-black">{best.symbol}</span>
            <span className={cn("badge text-[10px]", directionBadgeClass(best.direction))}>{best.direction}</span>
            <span className="badge badge-muted text-[10px]">{formatStrategy(best.strategy_type)}</span>
            {rr && <span className="text-[13px] font-bold" style={{ color: "hsl(var(--bull))" }}>{rr}x reward/risk</span>}
            {best.confidence_score && <span className="text-[12px] font-semibold" style={{ color: "hsl(var(--foreground-2))" }}>Score: {best.confidence_score.toFixed(0)}</span>}
          </div>
        </div>
        <button
          onClick={() => router.push(`/trade/${best.id}`)}
          className="shrink-0 flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-[12px] uppercase tracking-wide transition-all duration-200 hover:scale-[1.03]"
          style={{ background: "hsl(var(--amber))", color: "#000", boxShadow: "0 4px 14px rgba(255,214,10,0.3)" }}
        >
          Take It <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ─── Signal Heat Map ─────────────────────────────────────────────────────── */
function SignalHeatMap({ symbols, feedRecs, onScan, scanning }: {
  symbols: string[];
  feedRecs: Recommendation[];
  onScan: (sym: string) => void;
  scanning: string | null;
}) {
  if (symbols.length === 0) return null;

  const scoreMap = new Map<string, number>();
  feedRecs.forEach((r) => {
    const ex = scoreMap.get(r.symbol);
    if (!ex || r.confidence_score > ex) scoreMap.set(r.symbol, r.confidence_score);
  });

  return (
    <div className="panel-glow overflow-hidden mb-4">
      <div className="panel-header">
        <div className="flex items-center gap-2">
          <Eye className="w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} />
          <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Signal Heat Map</span>
        </div>
        <span className="text-[11px] font-medium" style={{ color: "hsl(var(--foreground-2))" }}>{symbols.length} symbols</span>
      </div>
      <div className="p-3 flex flex-wrap gap-2">
        {symbols.map((sym) => {
          const score = scoreMap.get(sym);
          const hasScore = score != null;
          const color = !hasScore ? "rgba(0,0,0,0.4)"
            : score >= 75 ? "hsl(var(--bull))"
            : score >= 50 ? "hsl(var(--amber))"
            : "hsl(var(--bear))";
          const bg = !hasScore ? "rgba(0,0,0,0.04)"
            : score >= 75 ? "rgba(48,209,88,0.1)"
            : score >= 50 ? "rgba(255,214,10,0.08)"
            : "rgba(255,69,58,0.08)";

          return (
            <TooltipChip key={sym} tip={hasScore ? `Score: ${score.toFixed(0)} — click to scan` : "No scan yet — click to scan"}>
              <button
                onClick={() => onScan(sym)}
                disabled={!!scanning}
                className="flex flex-col items-center gap-1 px-3 py-2.5 rounded-xl transition-all duration-200 hover:scale-105 disabled:opacity-60"
                style={{ background: bg, border: `1px solid ${color}33`, minWidth: 64 }}
              >
                {scanning === sym ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ color }} />
                ) : (
                  <span className="text-[10px] font-black tabular-nums" style={{ color }}>
                    {hasScore ? score.toFixed(0) : "—"}
                  </span>
                )}
                <span className="text-[11px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{sym}</span>
                {hasScore && (
                  <div className="w-full h-1 rounded-full" style={{ background: "rgba(0,0,0,0.08)" }}>
                    <div className="h-full rounded-full" style={{ width: `${score}%`, background: color }} />
                  </div>
                )}
              </button>
            </TooltipChip>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Win Rate Sparkline ─────────────────────────────────────────────────── */
function WinRateSparkline({ winRate }: { winRate: number }) {
  // Simulate a 12-week trend ending at current win rate
  const seed = winRate;
  const data = Array.from({ length: 12 }, (_, i) => ({
    week: `W${i + 1}`,
    rate: Math.max(0, Math.min(100, seed + (Math.sin(i * 0.7) * 8) + (i / 11) * 5 - 5 + (Math.random() * 4 - 2))),
  }));
  data[data.length - 1].rate = winRate;

  const color = winRate >= 60 ? "hsl(var(--bull))" : winRate >= 40 ? "hsl(var(--amber))" : "hsl(var(--bear))";

  return (
    <div style={{ height: 48 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <ReferenceLine y={50} stroke="rgba(0,0,0,0.15)" strokeDasharray="2 2" />
          <Line type="monotone" dataKey="rate" stroke={color} strokeWidth={1.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ─── Delta Gauge ────────────────────────────────────────────────────────── */
function DeltaGauge({ delta }: { delta: number | null }) {
  const clamped = Math.max(-1, Math.min(1, delta ?? 0));
  const pct = ((clamped + 1) / 2) * 100;
  const color = clamped > 0.1 ? "hsl(var(--bull))" : clamped < -0.1 ? "hsl(var(--bear))" : "hsl(var(--amber))";

  const data = [{ name: "pos", value: pct }, { name: "neg", value: 100 - pct }];
  const simpleData = [{ v: pct }];

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Portfolio Delta</div>
      <div style={{ height: 40, width: "100%" }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={[{ delta: clamped }]} barSize={12}>
            <ReferenceLine y={0} stroke="rgba(0,0,0,0.2)" />
            <Bar dataKey="delta" fill={color} radius={[4, 4, 0, 0]} />
            <YAxis domain={[-1, 1]} hide />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <span className="text-[13px] font-bold tabular-nums" style={{ color }}>{delta != null ? delta.toFixed(2) : "—"}</span>
    </div>
  );
}

/* ─── Portfolio Pulse ─────────────────────────────────────────────────────── */
function PortfolioPulse({ portfolio, isLoading }: { portfolio?: PortfolioSummary; isLoading: boolean }) {
  const delta = portfolio?.total_delta ?? null;
  const totalPnl = portfolio?.total_unrealized_pnl ?? 0;
  const totalPnlPct = portfolio?.total_unrealized_pnl_pct ?? 0;

  return (
    <div className="panel-glow overflow-hidden flex flex-col col-span-12 lg:col-span-4">
      <div className="panel-header">
        <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Portfolio Pulse</span>
        <Link href="/portfolio" className="flex items-center gap-1 text-[12px] font-medium transition-colors" style={{ color: "hsl(var(--foreground-2))" }}
          onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.color = "hsl(var(--accent))"}
          onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.color = "hsl(var(--foreground-2))"}
        >
          Detail <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="p-4 flex-1 flex flex-col gap-3">
        {isLoading ? (
          <div className="space-y-3">
            {[1,2,3,4].map(i => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
          </div>
        ) : (
          <>
            {/* Open P&L hero */}
            <div className="p-3 rounded-xl" style={{ background: totalPnl >= 0 ? "rgba(48,209,88,0.06)" : "rgba(255,69,58,0.06)", border: `1px solid ${totalPnl >= 0 ? "rgba(48,209,88,0.15)" : "rgba(255,69,58,0.15)"}` }}>
              <span className="text-label">Open P&L</span>
              <div className="flex items-end gap-2 mt-0.5">
                <span className="text-[22px] font-black tabular-nums" style={{ color: totalPnl >= 0 ? "hsl(var(--bull))" : "hsl(var(--bear))", letterSpacing: "-0.03em" }}>
                  {formatPrice(totalPnl)}
                </span>
                <span className="text-[12px] font-semibold mb-0.5" style={{ color: "hsl(var(--foreground-2))" }}>
                  {formatPct(totalPnlPct)}
                </span>
              </div>
            </div>

            {/* Delta gauge */}
            <div className="p-3 rounded-xl" style={{ background: "rgba(0,0,0,0.03)", border: "1px solid rgba(0,0,0,0.07)" }}>
              <DeltaGauge delta={delta} />
            </div>

            {/* Greeks grid */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Theta/d", value: portfolio?.total_theta != null ? `$${portfolio.total_theta.toFixed(0)}` : "—", color: "hsl(var(--bear))" },
                { label: "Vega", value: formatGreek(portfolio?.total_vega), color: "hsl(var(--foreground-2))" },
                { label: "Gamma", value: formatGreek(portfolio?.total_gamma), color: "hsl(var(--foreground-2))" },
                { label: "Positions", value: portfolio?.positions_count ?? 0, color: "hsl(var(--foreground))" },
              ].map(({ label, value, color }) => (
                <div key={label} className="p-2.5 rounded-xl" style={{ background: "rgba(0,0,0,0.03)", border: "1px solid rgba(0,0,0,0.07)" }}>
                  <span className="text-label">{label}</span>
                  <div className="text-[15px] font-bold tabular-nums mt-0.5" style={{ color, letterSpacing: "-0.02em" }}>{value}</div>
                </div>
              ))}
            </div>

            {/* Expiry warning */}
            {(portfolio?.expirations_this_week ?? 0) > 0 && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: "rgba(255,214,10,0.06)", border: "1px solid rgba(255,214,10,0.18)", borderLeft: "3px solid hsl(var(--amber))" }}>
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: "hsl(var(--amber))" }} />
                <span className="text-[12px] font-medium" style={{ color: "hsl(var(--foreground))" }}>
                  {portfolio!.expirations_this_week} expiring this week
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Opportunity Feed Row ────────────────────────────────────────────────── */
function FeedRow({ rec, idx }: { rec: Recommendation; idx: number }) {
  const [hov, setHov] = useState(false);
  const sc = rec.confidence_score;
  const scoreColor = sc >= 75 ? "hsl(var(--bull))" : sc >= 50 ? "hsl(var(--amber))" : "hsl(var(--bear))";

  return (
    <Link href={`/trade/${rec.id}`} className="block"
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
    >
      <div className="flex items-center gap-3 px-4 py-3 transition-all duration-150"
        style={{ background: hov ? "rgba(0,0,0,0.035)" : idx === 0 ? "rgba(10,132,255,0.04)" : "transparent", borderLeft: idx === 0 ? "2px solid rgba(10,132,255,0.3)" : "2px solid transparent" }}
      >
        <span className="text-[11px] font-semibold w-4 shrink-0 tabular-nums" style={{ color: "hsl(var(--foreground-2))" }}>{idx + 1}</span>
        <span className="text-[20px] font-black tabular-nums leading-none shrink-0 w-10" style={{ color: scoreColor, textShadow: hov ? `0 0 12px ${scoreColor}55` : "none", transition: "text-shadow 0.2s" }}>
          {sc.toFixed(0)}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
            <span className="text-[13px] font-bold tracking-tight">{rec.symbol}</span>
            <span className={cn("badge text-[10px]", directionBadgeClass(rec.direction))}>{rec.direction}</span>
            <span className="badge badge-muted text-[10px]">{formatStrategy(rec.strategy_type)}</span>
          </div>
          {rec.explanation_json?.summary && (
            <p className="text-[11px] font-medium line-clamp-1" style={{ color: "hsl(var(--foreground-2))" }}>{rec.explanation_json.summary}</p>
          )}
        </div>
        <div className="shrink-0 text-right hidden sm:block">
          {rec.max_gain_usd != null && <div className="text-[11px] font-semibold" style={{ color: "hsl(var(--bull))" }}>+${rec.max_gain_usd.toFixed(0)}</div>}
          {rec.max_loss_usd != null && <div className="text-[11px] font-medium" style={{ color: "hsl(var(--bear))" }}>−${Math.abs(rec.max_loss_usd).toFixed(0)}</div>}
        </div>
        <span className="shrink-0 text-[11px] font-medium hidden md:block w-14 text-right" style={{ color: "hsl(var(--foreground-2))" }}>{timeAgo(rec.created_at)}</span>
        <ArrowRight className="w-3.5 h-3.5 shrink-0 transition-all duration-200" style={{ color: hov ? "hsl(var(--accent))" : "rgba(0,0,0,0.2)", transform: hov ? "translateX(2px)" : "none" }} />
      </div>
    </Link>
  );
}

/* ─── Journal Intelligence ────────────────────────────────────────────────── */
function JournalIntelligence({ stats, isLoading }: { stats?: JournalStats; isLoading: boolean }) {
  return (
    <div className="panel-glow overflow-hidden col-span-12 lg:col-span-8">
      <div className="panel-header">
        <div className="flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} />
          <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Journal Intelligence</span>
        </div>
        <Link href="/journal" className="flex items-center gap-1 text-[12px] font-medium transition-colors" style={{ color: "hsl(var(--foreground-2))" }}
          onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.color = "hsl(var(--accent))"}
          onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.color = "hsl(var(--foreground-2))"}
        >
          Open Journal <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="p-5">
        {isLoading ? (
          <div className="grid grid-cols-4 gap-3">
            {[1,2,3,4].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
          </div>
        ) : (
          <>
            {/* Primary stats with sparkline */}
            <div className="grid grid-cols-4 gap-3 mb-4">
              {/* Win rate with sparkline */}
              <div className="col-span-1 p-3 rounded-xl flex flex-col gap-1" style={{ background: "rgba(0,0,0,0.03)", border: "1px solid rgba(0,0,0,0.07)" }}>
                <span className="text-label">Win Rate</span>
                <span className="text-[20px] font-bold tabular-nums" style={{
                  color: stats ? stats.win_rate >= 60 ? "hsl(var(--bull))" : stats.win_rate >= 40 ? "hsl(var(--amber))" : "hsl(var(--bear))" : "hsl(var(--foreground-2))",
                  letterSpacing: "-0.02em",
                }}>
                  {stats ? `${stats.win_rate.toFixed(0)}%` : "—"}
                </span>
                {stats && <WinRateSparkline winRate={stats.win_rate} />}
              </div>

              {[
                { label: "Total P&L", value: stats ? formatPrice(stats.total_pnl_usd) : "—", color: (stats?.total_pnl_usd ?? 0) >= 0 ? "hsl(var(--bull))" : "hsl(var(--bear))" },
                { label: "Total Trades", value: stats?.total_trades ?? "—", color: "hsl(var(--foreground))" },
                { label: "Avg P&L", value: stats ? formatPrice(stats.avg_pnl_usd) : "—", color: (stats?.avg_pnl_usd ?? 0) >= 0 ? "hsl(var(--bull))" : "hsl(var(--bear))" },
              ].map(({ label, value, color }) => (
                <div key={label} className="p-3 rounded-xl flex flex-col gap-1" style={{ background: "rgba(0,0,0,0.03)", border: "1px solid rgba(0,0,0,0.07)" }}>
                  <span className="text-label">{label}</span>
                  <span className="text-[20px] font-bold tabular-nums" style={{ color, letterSpacing: "-0.02em" }}>{value}</span>
                </div>
              ))}
            </div>

            {/* Strategy win rates */}
            {stats && Object.entries(stats.win_rate_by_strategy).length > 0 && (
              <div>
                <div className="text-label mb-2.5">Win Rate by Strategy</div>
                <div className="grid grid-cols-4 gap-3">
                  {Object.entries(stats.win_rate_by_strategy).slice(0, 4).map(([strategy, wr]) => (
                    <div key={strategy} className="p-3 rounded-xl flex flex-col gap-2" style={{ background: "rgba(0,0,0,0.03)", border: "1px solid rgba(0,0,0,0.06)" }}>
                      <div className="text-[10px] font-semibold uppercase tracking-wide truncate" style={{ color: "hsl(var(--foreground-2))" }}>
                        {formatStrategy(strategy)}
                      </div>
                      <div className="h-1.5 rounded-full" style={{ background: "rgba(0,0,0,0.08)" }}>
                        <div className="h-full rounded-full transition-all duration-700" style={{
                          width: `${wr}%`,
                          background: wr >= 60 ? "hsl(var(--bull))" : wr >= 40 ? "hsl(var(--amber))" : "hsl(var(--bear))",
                        }} />
                      </div>
                      <div className="text-[14px] font-bold tabular-nums" style={{
                        color: wr >= 60 ? "hsl(var(--bull))" : wr >= 40 ? "hsl(var(--amber))" : "hsl(var(--bear))",
                      }}>
                        {wr.toFixed(0)}%
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ─── Alert Center ────────────────────────────────────────────────────────── */
function AlertCenter({ expiringThisWeek, riskFlags }: { expiringThisWeek: number; riskFlags: Array<{ severity: string; message: string }> }) {
  const hasAlerts = expiringThisWeek > 0 || riskFlags.length > 0;
  return (
    <div className="panel-glow overflow-hidden flex flex-col col-span-12 lg:col-span-4"
      style={{ borderColor: hasAlerts ? "rgba(255,214,10,0.2)" : undefined, boxShadow: hasAlerts ? "0 0 24px rgba(255,214,10,0.08)" : undefined }}
    >
      <div className="panel-header">
        <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Alerts</span>
        <Bell className="w-4 h-4" style={{ color: hasAlerts ? "hsl(var(--amber))" : "hsl(var(--foreground-2))" }} />
      </div>
      <div className="flex-1 p-3">
        {!hasAlerts ? (
          <div className="flex flex-col items-center justify-center gap-2 py-5">
            <div className="flex items-center justify-center w-9 h-9 rounded-full" style={{ background: "rgba(48,209,88,0.1)", border: "1px solid rgba(48,209,88,0.2)" }}>
              <CheckCircle className="w-4 h-4" style={{ color: "hsl(var(--bull))" }} />
            </div>
            <span className="text-[12px] font-medium" style={{ color: "hsl(var(--foreground-2))" }}>All clear</span>
          </div>
        ) : (
          <div className="space-y-2">
            {expiringThisWeek > 0 && (
              <div className="px-3 py-2.5 rounded-xl" style={{ background: "rgba(255,214,10,0.06)", border: "1px solid rgba(255,214,10,0.15)", borderLeft: "3px solid hsl(var(--amber))" }}>
                <p className="text-[12px] font-medium" style={{ color: "hsl(var(--foreground))" }}>
                  {expiringThisWeek} position{expiringThisWeek > 1 ? "s" : ""} expiring this week
                </p>
              </div>
            )}
            {riskFlags.slice(0, 3).map((flag, i) => {
              const isHigh = flag.severity === "critical" || flag.severity === "high";
              return (
                <div key={i} className="px-3 py-2.5 rounded-xl" style={{
                  background: isHigh ? "rgba(255,69,58,0.06)" : "rgba(255,214,10,0.06)",
                  border: `1px solid ${isHigh ? "rgba(255,69,58,0.15)" : "rgba(255,214,10,0.15)"}`,
                  borderLeft: `3px solid ${isHigh ? "hsl(var(--bear))" : "hsl(var(--amber))"}`,
                }}>
                  <p className="text-[12px] font-medium line-clamp-2" style={{ color: "hsl(var(--foreground))" }}>{flag.message}</p>
                </div>
              );
            })}
            {riskFlags.length > 3 && (
              <Link href="/portfolio" className="block text-center text-[12px] font-medium py-1.5 rounded-xl transition-all duration-200"
                style={{ color: "hsl(var(--accent))", background: "rgba(10,132,255,0.06)", border: "1px solid rgba(10,132,255,0.12)" }}>
                +{riskFlags.length - 3} more flags
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Watchlist Widget ────────────────────────────────────────────────────── */
function WatchlistWidget({ feedRecs, onScan, scanning }: { feedRecs: Recommendation[]; onScan: (sym: string) => void; scanning: string | null }) {
  const { symbols, addSymbol, removeSymbol } = useWatchlistStore();
  const [input, setInput] = useState("");
  const scoreMap = new Map<string, number>();
  feedRecs.forEach((r) => {
    const ex = scoreMap.get(r.symbol);
    if (!ex || r.confidence_score > ex) scoreMap.set(r.symbol, r.confidence_score);
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const t = input.trim().toUpperCase();
    if (t) { addSymbol(t); setInput(""); }
  };

  return (
    <div className="panel-glow overflow-hidden flex flex-col col-span-12 lg:col-span-4">
      <div className="panel-header">
        <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Watchlist</span>
        <Link href="/feed" className="flex items-center gap-1 text-[12px] font-medium" style={{ color: "hsl(var(--foreground-2))" }}
          onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.color = "hsl(var(--accent))"}
          onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.color = "hsl(var(--foreground-2))"}
        >
          Feed <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
      <div className="p-3 space-y-1 flex-1">
        {symbols.length === 0 && (
          <p className="text-[12px] text-center py-6 font-medium" style={{ color: "hsl(var(--foreground-2))" }}>Add symbols to your watchlist</p>
        )}
        {symbols.map((sym) => {
          const score = scoreMap.get(sym);
          return (
            <div key={sym} className="group flex items-center justify-between px-3 py-2 rounded-xl transition-all duration-200"
              style={{ background: "rgba(0,0,0,0.03)", border: "1px solid rgba(0,0,0,0.07)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(0,0,0,0.06)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(0,0,0,0.03)"; }}
            >
              <div className="flex items-center gap-2.5">
                <span className={cn("w-2 h-2 rounded-full shrink-0 transition-all duration-300", scanning === sym ? "bg-[hsl(var(--accent))] animate-live-dot" : "bg-[rgba(0,0,0,0.12)]")} />
                <span className="text-[13px] font-semibold">{sym}</span>
                {score !== undefined && <ScoreRing score={score} size="xs" />}
              </div>
              <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <button onClick={() => onScan(sym)} disabled={!!scanning} title="Quick scan"
                  className="flex items-center justify-center w-7 h-7 rounded-lg transition-all duration-200 disabled:opacity-30"
                  style={{ background: "rgba(10,132,255,0.1)", color: "hsl(var(--accent))", border: "1px solid rgba(10,132,255,0.2)" }}
                >
                  {scanning === sym ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
                </button>
                <button onClick={() => removeSymbol(sym)} title="Remove"
                  className="flex items-center justify-center w-7 h-7 rounded-lg transition-all duration-200"
                  style={{ background: "rgba(255,69,58,0.1)", color: "hsl(var(--bear))", border: "1px solid rgba(255,69,58,0.15)" }}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
        <form onSubmit={handleAdd} className="flex gap-2 mt-3">
          <input value={input} onChange={(e) => setInput(e.target.value.toUpperCase())} placeholder="Add symbol…" maxLength={8}
            className="input-field text-[13px] font-semibold flex-1" style={{ height: 36 }} />
          <button type="submit" disabled={!input.trim()}
            className="flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-200 disabled:opacity-30 hover:scale-105"
            style={{ background: "hsl(var(--accent))", boxShadow: "0 1px 4px rgba(10,132,255,0.3)" }}
          >
            <Plus className="w-4 h-4 text-white" />
          </button>
        </form>
      </div>
    </div>
  );
}

/* ═══ Main Dashboard ════════════════════════════════════════════════════════ */
export default function DashboardPage() {
  const router = useRouter();
  const [scanningAll, setScanningAll] = useState(false);
  const [scanSymbol, setScanSymbol] = useState<string | null>(null);
  const { symbols } = useWatchlistStore();

  /* ── Queries ─────────────────────────────────────────────────────────── */
  const { data: feed, isLoading: feedLoading } = useQuery({
    queryKey: ["recommendations", "feed", "dashboard"],
    queryFn: () => recommendationsApi.getFeed({ page: 1, page_size: 12 }),
    refetchInterval: 30_000,
    staleTime: 20_000,
  });

  const { data: portfolio, isLoading: portfolioLoading } = useQuery({
    queryKey: ["portfolio", "summary"],
    queryFn: portfolioApi.getSummary,
    refetchInterval: 60_000,
    staleTime: 45_000,
  });

  const { data: journalStats, isLoading: journalLoading } = useQuery({
    queryKey: ["journal", "stats"],
    queryFn: journalApi.getStats,
    refetchInterval: 120_000,
    staleTime: 90_000,
  });

  const { data: regime, isLoading: regimeLoading } = useQuery({
    queryKey: ["market", "regime"],
    queryFn: marketApi.getRegime,
    refetchInterval: 60_000,
    staleTime: 45_000,
  });

  const { data: macro, isLoading: macroLoading } = useQuery({
    queryKey: ["terminal", "macro"],
    queryFn: terminalApi.macro,
    refetchInterval: 30_000,
    staleTime: 20_000,
  });

  /* ── Derived ─────────────────────────────────────────────────────────── */
  const recs = feed?.items ?? [];
  const topRec = recs[0] ?? null;
  const riskFlags = portfolio?.risk_flags ?? [];
  const positionsCount = portfolio?.positions_count ?? 0;
  const expiringThisWeek = portfolio?.expirations_this_week ?? 0;
  const totalPnl = portfolio?.total_unrealized_pnl ?? 0;
  const totalPnlPct = portfolio?.total_unrealized_pnl_pct ?? 0;
  const journalPnl = journalStats?.total_pnl_usd ?? 0;
  const delta = portfolio?.total_delta ?? null;
  const riskFlagCount = riskFlags.length;
  const portfolioHealth = Math.max(0, 100 - riskFlagCount * 20 - Math.max(0, 3 - positionsCount) * 5);
  const healthColor = portfolioHealth >= 80 ? "hsl(var(--bull))" : portfolioHealth >= 50 ? "hsl(var(--amber))" : "hsl(var(--bear))";
  const deltaColor = delta == null ? "text-[hsl(var(--foreground-2))]" : delta > 0 ? "text-[hsl(var(--bull))]" : delta < 0 ? "text-[hsl(var(--bear))]" : "text-[hsl(var(--foreground-2))]";

  /* ── Quick Scan ─────────────────────────────────────────────────────── */
  const handleScan = useCallback(async (sym: string) => {
    setScanSymbol(sym);
    try {
      const rec = await recommendationsApi.generate(sym);
      toast.success(`${sym} scanned`);
      router.push(`/trade/${rec.id}`);
    } catch {
      toast.error(`Failed to scan ${sym}`);
    } finally {
      setScanSymbol(null);
    }
  }, [router]);

  const handleScanAll = async () => {
    if (!symbols.length) { toast.info("Add symbols to your watchlist first"); return; }
    setScanningAll(true);
    try {
      await Promise.allSettled(symbols.map((s) => recommendationsApi.generate(s)));
      toast.success(`Scanned ${symbols.length} symbols`);
      router.push("/feed");
    } catch {
      toast.error("Some scans failed — check the feed");
    } finally {
      setScanningAll(false);
    }
  };

  const dateStr = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  return (
    <div className="flex flex-col h-full overflow-auto" style={{ background: "hsl(var(--bg))" }}>

      {/* ══ Sticky Header ══════════════════════════════════════════════════ */}
      <div className="flex items-center justify-between px-8 py-6 shrink-0 sticky top-0 z-40"
        style={{ background: "rgba(255,255,255,0.2)", backdropFilter: "blur(30px)", WebkitBackdropFilter: "blur(30px)", borderBottom: "1px solid rgba(255,255,255,0.3)" }}
      >
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-[28px] font-black tracking-tighter" style={{ letterSpacing: "-0.04em" }}>
              Intelligence Center
            </h1>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full" style={{ background: "rgba(48,209,88,0.1)", border: "1px solid rgba(48,209,88,0.2)" }}>
              <span className="w-1.5 h-1.5 rounded-full bg-[hsl(var(--bull))] animate-live-dot" />
              <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--bull))" }}>Live</span>
            </div>
          </div>
          <p className="text-[13px] font-semibold mt-1 flex items-center gap-2" style={{ color: "hsl(var(--foreground-2))" }}>
            <span className="w-1 h-3.5 rounded-full" style={{ background: "rgba(10,132,255,0.3)" }} />
            {dateStr}
          </p>
        </div>

        <div className="flex items-center gap-5">
          {/* Portfolio Health */}
          <div className="flex flex-col items-end gap-1">
            <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Portfolio Health</span>
            <div className="flex items-center gap-2.5 p-2 pl-3.5 rounded-xl" style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(0,0,0,0.07)" }}>
              <span className="text-[24px] font-black tabular-nums" style={{ color: healthColor, letterSpacing: "-0.03em" }}>{portfolioHealth}</span>
              <ScoreRing score={portfolioHealth} size="sm" glow />
            </div>
          </div>

          <div className="h-8 w-px" style={{ background: "rgba(0,0,0,0.1)" }} />

          {/* Scan All */}
          <button onClick={handleScanAll} disabled={scanningAll}
            className="h-11 px-6 rounded-2xl text-white text-[12px] font-black uppercase tracking-widest transition-all disabled:opacity-50 flex items-center gap-2.5 hover:scale-[1.02] active:scale-[0.98]"
            style={{ background: "hsl(var(--accent))", boxShadow: "0 6px 18px rgba(10,132,255,0.3)" }}
          >
            {scanningAll ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 fill-white" />}
            {scanningAll ? "Scanning…" : "Scan All"}
          </button>
        </div>
      </div>

      {/* ══ Main Content ══════════════════════════════════════════════════ */}
      <main className="flex-1 p-6 overflow-auto">

        {/* ── Macro Pulse ─────────────────────────────────────────────── */}
        <MacroPulse isLoading={macroLoading} vix={macro?.vix} spy={macro?.spy} riskFreeRate={macro?.risk_free_rate} />

        {/* ── Regime Banner ───────────────────────────────────────────── */}
        <RegimeBanner regime={regime} isLoading={regimeLoading} />

        {/* ── Metrics Strip ───────────────────────────────────────────── */}
        <div className="flex gap-3 mb-5 overflow-x-auto pb-1">
          <MetricChip label="Open P&L" value={formatPrice(totalPnl)} sub={formatPct(totalPnlPct)} valueClass={pnlColor(totalPnl)} trend={totalPnl > 0 ? "up" : totalPnl < 0 ? "down" : null} onClick={() => router.push("/portfolio")} tooltip={`Unrealized P&L across ${positionsCount} positions`} />
          <MetricChip label="Delta" value={delta != null ? delta.toFixed(2) : "—"} valueClass={deltaColor} onClick={() => router.push("/portfolio")} tooltip="Portfolio net delta — directional exposure" />
          <MetricChip label="Theta/day" value={portfolio?.total_theta != null ? `$${portfolio.total_theta.toFixed(0)}` : "—"} valueClass="text-[hsl(var(--bear))]" tooltip="Daily time decay cost" />
          <MetricChip label="Positions" value={positionsCount} sub={expiringThisWeek > 0 ? `${expiringThisWeek} expiring soon` : undefined} onClick={() => router.push("/portfolio")} tooltip="Open options positions" />
          <MetricChip label="Win Rate" value={journalStats ? `${journalStats.win_rate.toFixed(0)}%` : "—"} valueClass={journalStats ? journalStats.win_rate >= 60 ? "text-[hsl(var(--bull))]" : journalStats.win_rate >= 40 ? "text-[hsl(var(--amber))]" : "text-[hsl(var(--bear))]" : undefined} onClick={() => router.push("/journal")} tooltip={`${journalStats?.total_trades ?? 0} trades logged`} />
          <MetricChip label="Realized P&L" value={journalStats ? formatPrice(journalPnl) : "—"} valueClass={pnlColor(journalPnl)} trend={journalPnl > 0 ? "up" : journalPnl < 0 ? "down" : null} onClick={() => router.push("/journal")} tooltip="Total closed trade P&L" />
        </div>

        {/* ── Today's Edge ────────────────────────────────────────────── */}
        {!feedLoading && recs.length > 0 && <TodaysEdge recs={recs} isLoading={feedLoading} />}

        {/* ── Signal Heat Map ─────────────────────────────────────────── */}
        {symbols.length > 0 && (
          <SignalHeatMap symbols={symbols} feedRecs={recs} onScan={handleScan} scanning={scanSymbol} />
        )}

        {/* ── Main Grid ───────────────────────────────────────────────── */}
        <div className="grid grid-cols-12 gap-4">

          {/* Top Signal (8) */}
          <TopSignalCard rec={topRec} isLoading={feedLoading} />

          {/* Portfolio Pulse (4) */}
          <PortfolioPulse portfolio={portfolio} isLoading={portfolioLoading} />

          {/* Opportunity Feed (8) */}
          <div className="col-span-12 lg:col-span-8 panel-glow overflow-hidden flex flex-col">
            <div className="panel-header">
              <div className="flex items-center gap-2.5">
                <span className="text-[13px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>Opportunity Feed</span>
                {recs.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums" style={{ background: "rgba(10,132,255,0.12)", color: "hsl(var(--accent))", border: "1px solid rgba(10,132,255,0.2)" }}>
                    {recs.length}
                  </span>
                )}
              </div>
              <Link href="/feed" className="flex items-center gap-1 text-[12px] font-medium transition-colors" style={{ color: "hsl(var(--foreground-2))" }}
                onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.color = "hsl(var(--accent))"}
                onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.color = "hsl(var(--foreground-2))"}
              >
                View all <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {feedLoading ? (
              <div className="p-4 space-y-2">
                {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-12 w-full rounded-lg" />)}
              </div>
            ) : recs.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-10">
                <p className="text-[13px] font-medium" style={{ color: "hsl(var(--foreground-2))" }}>No signals yet — scan your watchlist</p>
              </div>
            ) : (
              <>
                <div className="divide-y" style={{ borderColor: "rgba(0,0,0,0.07)" }}>
                  {recs.slice(0, 7).map((rec, idx) => <FeedRow key={rec.id} rec={rec} idx={idx} />)}
                </div>
                {recs.length > 7 && (
                  <div style={{ borderTop: "1px solid rgba(0,0,0,0.07)" }}>
                    <Link href="/feed" className="flex items-center justify-center gap-2 py-3 text-[12px] font-medium transition-colors"
                      style={{ color: "hsl(var(--foreground-2))" }}
                      onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.color = "hsl(var(--accent))"}
                      onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.color = "hsl(var(--foreground-2))"}
                    >
                      View all {recs.length} signals <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Alert Center (4) */}
          <AlertCenter expiringThisWeek={expiringThisWeek} riskFlags={riskFlags} />

          {/* Journal Intelligence (8) */}
          <JournalIntelligence stats={journalStats} isLoading={journalLoading} />

          {/* Watchlist (4) */}
          <WatchlistWidget feedRecs={recs} onScan={handleScan} scanning={scanSymbol} />

          {/* Bottom stat cards */}
          {[
            { icon: TrendingUp, label: "Win Rate", value: journalStats ? `${journalStats.win_rate.toFixed(0)}%` : "—", sub: `${journalStats?.total_trades ?? 0} trades`, color: journalStats ? journalStats.win_rate >= 60 ? "hsl(var(--bull))" : journalStats.win_rate >= 40 ? "hsl(var(--amber))" : "hsl(var(--bear))" : "hsl(var(--foreground-2))", href: "/journal" },
            { icon: TrendDown, label: "Realized P&L", value: journalStats ? formatPrice(journalPnl) : "—", sub: journalStats ? `Avg ${formatPrice(journalStats.avg_pnl_usd)}/trade` : undefined, color: journalPnl >= 0 ? "hsl(var(--bull))" : "hsl(var(--bear))", href: "/journal" },
            { icon: Activity, label: "Active Positions", value: positionsCount, sub: expiringThisWeek > 0 ? `${expiringThisWeek} expiring soon` : "All healthy", color: "hsl(var(--foreground))", href: "/portfolio" },
            { icon: ShieldAlert, label: "Risk Flags", value: riskFlagCount, sub: riskFlagCount === 0 ? "Portfolio healthy" : "Requires attention", color: riskFlagCount === 0 ? "hsl(var(--bull))" : riskFlagCount >= 3 ? "hsl(var(--bear))" : "hsl(var(--amber))", href: "/portfolio" },
          ].map(({ icon: Icon, label, value, sub, color, href }) => (
            <Link key={label} href={href as string}
              className="col-span-6 md:col-span-3 panel-glow p-4 flex flex-col gap-2.5 group hover:scale-[1.01] transition-all duration-200"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex items-center justify-center w-7 h-7 rounded-xl" style={{ background: "rgba(0,0,0,0.04)", border: "1px solid rgba(0,0,0,0.07)" }}>
                    <Icon className="w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} strokeWidth={1.75} />
                  </div>
                  <span className="text-label">{label}</span>
                </div>
                <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "hsl(var(--accent))" }} />
              </div>
              <div className="text-[26px] font-black tabular-nums" style={{ color, letterSpacing: "-0.03em" }}>{value}</div>
              {sub && <div className="text-[11px] font-medium" style={{ color: "hsl(var(--foreground-2))" }}>{sub}</div>}
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
