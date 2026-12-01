"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo, useRef } from "react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import {
  RefreshCw, Sparkles, TrendingUp, TrendingDown, Plus, X,
  ChevronDown, ChevronUp, Download, Filter, Trophy, Skull,
  Calendar, BarChart2, Tag,
} from "lucide-react";
import { toast } from "sonner";
import { Topbar } from "@/components/layout/topbar";
import {
  cn, formatPrice, formatDate, pnlColor, formatPct, formatStrategy,
} from "@/lib/utils";
import { journalApi, type CreateJournalEntry } from "@/lib/api/journal";
import type { JournalEntry, JournalStats, TradeOutcome } from "@/lib/types";

/* ─── Constants ──────────────────────────────────────────────────────────── */

const OUTCOME_BADGE: Record<string, string> = {
  win: "badge-bull",
  loss: "badge-bear",
  scratch: "badge-neutral",
  open: "badge-accent",
  expired: "badge-muted",
};

const OUTCOMES: TradeOutcome[] = ["open", "win", "loss", "scratch", "expired"];

const STRATEGY_OPTIONS = [
  "long_call", "long_put", "covered_call", "cash_secured_put",
  "bull_call_spread", "bear_put_spread", "iron_condor", "iron_butterfly",
  "straddle", "strangle", "calendar_spread", "diagonal_spread",
];

/* ─── Tag generator ──────────────────────────────────────────────────────── */
function autoTags(entry: JournalEntry): string[] {
  const tags: string[] = [];
  if (entry.outcome === "win") tags.push("Winner");
  if (entry.outcome === "loss") tags.push("Loser");
  if (entry.hold_duration_days != null) {
    if (entry.hold_duration_days <= 3) tags.push("Quick");
    else if (entry.hold_duration_days >= 30) tags.push("Long Hold");
  }
  if (entry.pnl_pct != null && Math.abs(entry.pnl_pct) > 50) tags.push("High Impact");
  if (entry.strategy_type?.includes("condor") || entry.strategy_type?.includes("butterfly"))
    tags.push("High IV");
  if (entry.ai_review) tags.push("AI Reviewed");
  return [...tags, ...(entry.tags ?? [])];
}

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function sharpeEstimate(entries: JournalEntry[]): string {
  const closed = entries.filter(
    (e) => e.pnl_usd != null && (e.outcome === "win" || e.outcome === "loss" || e.outcome === "scratch")
  );
  if (closed.length < 2) return "—";
  const pnls = closed.map((e) => e.pnl_usd!);
  const mean = pnls.reduce((a, b) => a + b, 0) / pnls.length;
  const std = Math.sqrt(pnls.reduce((a, b) => a + (b - mean) ** 2, 0) / pnls.length);
  if (std === 0) return "—";
  return ((mean / std) * Math.sqrt(252)).toFixed(2);
}

/* ─── New Entry Slide Panel ──────────────────────────────────────────────── */
function NewEntryPanel({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<Partial<CreateJournalEntry>>({ symbol: "" });

  const createMutation = useMutation({
    mutationFn: (payload: CreateJournalEntry) => journalApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["journal"] });
      toast.success("Journal entry created");
      onClose();
    },
    onError: () => toast.error("Failed to create entry"),
  });

  const set = (field: keyof CreateJournalEntry, value: string | number | boolean | undefined) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.symbol?.trim()) return toast.error("Symbol required");
    createMutation.mutate(form as CreateJournalEntry);
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      {/* Panel */}
      <div className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md flex flex-col bg-[hsl(var(--surface-0))] border-l-2 border-border shadow-2xl overflow-hidden">
        <div className="panel-header flex items-center justify-between shrink-0 px-5 py-4">
          <span className="section-label text-[hsl(var(--accent))]">New Journal Entry</span>
          <button onClick={onClose} className="btn-ghost w-7 h-7 p-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">

            {/* Symbol + Direction */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-2xs font-bold uppercase tracking-widest text-muted-foreground block mb-1">
                  Symbol *
                </label>
                <input
                  value={form.symbol ?? ""}
                  onChange={(e) => set("symbol", e.target.value.toUpperCase())}
                  placeholder="AAPL"
                  required
                  className="input-field w-full font-mono font-bold uppercase tracking-widest"
                />
              </div>
              <div>
                <label className="text-2xs font-bold uppercase tracking-widest text-muted-foreground block mb-1">
                  Outcome
                </label>
                <select
                  value={form.outcome ?? ""}
                  onChange={(e) => set("outcome", e.target.value || undefined)}
                  className="input-field w-full font-mono"
                >
                  <option value="">— Select —</option>
                  {OUTCOMES.map((o) => (
                    <option key={o} value={o}>
                      {o.charAt(0).toUpperCase() + o.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Strategy */}
            <div>
              <label className="text-2xs font-bold uppercase tracking-widest text-muted-foreground block mb-1">
                Strategy Type
              </label>
              <select
                value={form.strategy_type ?? ""}
                onChange={(e) => set("strategy_type", e.target.value || undefined)}
                className="input-field w-full font-mono"
              >
                <option value="">— Select Strategy —</option>
                {STRATEGY_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {formatStrategy(s)}
                  </option>
                ))}
              </select>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-2xs font-mono text-muted-foreground block mb-1">
                  Entry Date
                </label>
                <input
                  type="date"
                  onChange={(e) => set("entry_date" as keyof CreateJournalEntry, e.target.value)}
                  className="input-field w-full font-mono"
                />
              </div>
              <div>
                <label className="text-2xs font-mono text-muted-foreground block mb-1">
                  Hold Days
                </label>
                <input
                  type="number"
                  value={form.hold_duration_days ?? ""}
                  onChange={(e) =>
                    set("hold_duration_days", e.target.value ? Number(e.target.value) : undefined)
                  }
                  min="0"
                  step="1"
                  placeholder="0"
                  className="input-field w-full font-mono"
                />
              </div>
            </div>

            {/* Prices */}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-2xs font-mono text-muted-foreground block mb-1">
                  Premium In ($)
                </label>
                <input
                  type="number"
                  value={form.actual_entry_price ?? ""}
                  onChange={(e) =>
                    set("actual_entry_price", e.target.value ? Number(e.target.value) : undefined)
                  }
                  step="0.01"
                  className="input-field w-full font-mono"
                />
              </div>
              <div>
                <label className="text-2xs font-mono text-muted-foreground block mb-1">
                  P&L ($)
                </label>
                <input
                  type="number"
                  value={form.pnl_usd ?? ""}
                  onChange={(e) =>
                    set("pnl_usd", e.target.value ? Number(e.target.value) : undefined)
                  }
                  step="0.01"
                  className="input-field w-full font-mono"
                />
              </div>
              <div>
                <label className="text-2xs font-mono text-muted-foreground block mb-1">
                  P&L (%)
                </label>
                <input
                  type="number"
                  value={form.pnl_pct ?? ""}
                  onChange={(e) =>
                    set("pnl_pct", e.target.value ? Number(e.target.value) : undefined)
                  }
                  step="0.01"
                  className="input-field w-full font-mono"
                />
              </div>
            </div>

            {/* Thesis */}
            <div>
              <label className="text-2xs font-bold uppercase tracking-widest text-muted-foreground block mb-1">
                Trade Thesis
              </label>
              <textarea
                value={form.thesis ?? ""}
                onChange={(e) => set("thesis", e.target.value)}
                rows={2}
                placeholder="Why did you take this trade? What was the setup?"
                className="input-field w-full font-mono text-xs resize-none"
              />
            </div>

            {/* Notes */}
            <div>
              <label className="text-2xs font-bold uppercase tracking-widest text-muted-foreground block mb-1">
                Notes
              </label>
              <textarea
                value={form.user_notes ?? ""}
                onChange={(e) => set("user_notes", e.target.value)}
                rows={3}
                placeholder="Post-trade reflections, execution notes…"
                className="input-field w-full font-mono text-xs resize-none"
              />
            </div>

            {/* Emotion */}
            <div>
              <label className="text-2xs font-mono text-muted-foreground block mb-1">
                Emotion Tag
              </label>
              <select
                value={form.emotion_tag ?? ""}
                onChange={(e) => set("emotion_tag", e.target.value || undefined)}
                className="input-field w-full font-mono"
              >
                <option value="">— None —</option>
                {["calm", "confident", "anxious", "fomo", "revenge", "overconfident"].map((e) => (
                  <option key={e} value={e}>
                    {e.charAt(0).toUpperCase() + e.slice(1)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="shrink-0 border-t-2 border-border p-4 flex gap-2">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="btn-primary flex-1"
            >
              {createMutation.isPending ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              Save Entry
            </button>
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

/* ─── Performance Dashboard ──────────────────────────────────────────────── */
function PerformanceDashboard({
  stats,
  entries,
}: {
  stats: JournalStats;
  entries: JournalEntry[];
}) {
  // Build equity curve from entries sorted by date
  const equityCurve = useMemo(() => {
    const sorted = [...entries]
      .filter((e) => e.pnl_usd != null)
      .sort((a, b) => a.entry_date.localeCompare(b.entry_date));
    let cumPnl = 0;
    return sorted.map((e) => {
      cumPnl += e.pnl_usd!;
      return { date: e.entry_date.slice(5), pnl: Math.round(cumPnl * 100) / 100 };
    });
  }, [entries]);

  const avgWin = useMemo(() => {
    const wins = entries.filter((e) => e.outcome === "win" && e.pnl_usd != null);
    if (!wins.length) return 0;
    return wins.reduce((a, e) => a + e.pnl_usd!, 0) / wins.length;
  }, [entries]);

  const avgLoss = useMemo(() => {
    const losses = entries.filter((e) => e.outcome === "loss" && e.pnl_usd != null);
    if (!losses.length) return 0;
    return Math.abs(losses.reduce((a, e) => a + e.pnl_usd!, 0) / losses.length);
  }, [entries]);

  const winRate = stats.win_rate;
  const sharpe = sharpeEstimate(entries);

  const donutData = [
    { name: "Win", value: Math.round(winRate) },
    { name: "Loss", value: 100 - Math.round(winRate) },
  ];

  const barData = [
    { name: "Avg Win", value: avgWin },
    { name: "Avg Loss", value: avgLoss },
  ];

  const isPositive = equityCurve.length > 0 && equityCurve[equityCurve.length - 1].pnl >= 0;

  return (
    <div className="panel panel-glow">
      <div className="panel-header flex items-center justify-between">
        <span className="section-label">Performance Dashboard</span>
        <div className="flex items-center gap-4">
          <Metric
            label="Total P&L"
            value={formatPrice(stats.total_pnl_usd)}
            cls={pnlColor(stats.total_pnl_usd)}
          />
          <Metric label="Trades" value={String(stats.total_trades)} cls="" />
          <Metric label="Sharpe" value={sharpe} cls="" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-0 divide-x divide-border border-t border-border">
        {/* Equity curve */}
        <div className="col-span-2 p-4">
          <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
            P&L Equity Curve
          </div>
          {equityCurve.length > 1 ? (
            <ResponsiveContainer width="100%" height={120}>
              <AreaChart data={equityCurve} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor={isPositive ? "hsl(var(--bull))" : "hsl(var(--bear))"}
                      stopOpacity={0.3}
                    />
                    <stop
                      offset="95%"
                      stopColor={isPositive ? "hsl(var(--bull))" : "hsl(var(--bear))"}
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 8, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 8, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `$${v}`}
                  width={48}
                />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--surface-0))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 4,
                    fontSize: 11,
                    fontFamily: "monospace",
                  }}
                  formatter={(v: number) => [formatPrice(v), "Cum P&L"]}
                />
                <Area
                  type="monotone"
                  dataKey="pnl"
                  stroke={isPositive ? "hsl(var(--bull))" : "hsl(var(--bear))"}
                  strokeWidth={2}
                  fill="url(#eqGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[120px] flex items-center justify-center">
              <span className="text-2xs font-mono text-muted-foreground">Not enough data</span>
            </div>
          )}
        </div>

        {/* Win rate donut */}
        <div className="p-4 flex flex-col items-center justify-center gap-3">
          <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground">
            Win Rate
          </div>
          <div className="relative">
            <PieChart width={100} height={100}>
              <Pie
                data={donutData}
                cx={50}
                cy={50}
                innerRadius={30}
                outerRadius={44}
                startAngle={90}
                endAngle={-270}
                paddingAngle={2}
                dataKey="value"
              >
                <Cell fill="hsl(var(--bull))" />
                <Cell fill="hsl(var(--bear))" opacity={0.3} />
              </Pie>
            </PieChart>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-sm font-black font-mono text-bull">
                {winRate.toFixed(0)}%
              </span>
            </div>
          </div>

          {/* Avg win vs loss bars */}
          <div className="w-full">
            <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground mb-2 text-center">
              Avg Win vs Loss
            </div>
            <ResponsiveContainer width="100%" height={60}>
              <BarChart data={barData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <Bar dataKey="value" radius={[2, 2, 0, 0]}>
                  <Cell fill="hsl(var(--bull))" />
                  <Cell fill="hsl(var(--bear))" />
                </Bar>
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 8, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--surface-0))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 4,
                    fontSize: 11,
                    fontFamily: "monospace",
                  }}
                  formatter={(v: number) => [formatPrice(v), ""]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── P&L Calendar Heatmap ───────────────────────────────────────────────── */
function PnLCalendarHeatmap({ entries }: { entries: JournalEntry[] }) {
  const dailyPnl = useMemo(() => {
    const map: Record<string, number> = {};
    entries.forEach((e) => {
      if (e.pnl_usd != null) {
        map[e.entry_date] = (map[e.entry_date] ?? 0) + e.pnl_usd;
      }
    });
    return map;
  }, [entries]);

  // Build last 52 weeks of days
  const weeks = useMemo(() => {
    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - 363);
    // align to Sunday
    start.setDate(start.getDate() - start.getDay());

    const allWeeks: { date: string; pnl: number | null }[][] = [];
    let current = new Date(start);

    while (current <= today) {
      const week: { date: string; pnl: number | null }[] = [];
      for (let d = 0; d < 7; d++) {
        const iso = current.toISOString().slice(0, 10);
        week.push({ date: iso, pnl: dailyPnl[iso] ?? null });
        current.setDate(current.getDate() + 1);
      }
      allWeeks.push(week);
    }
    return allWeeks;
  }, [dailyPnl]);

  const maxAbs = useMemo(() => {
    const vals = Object.values(dailyPnl).map(Math.abs);
    return vals.length ? Math.max(...vals) : 1;
  }, [dailyPnl]);

  function cellColor(pnl: number | null): string {
    if (pnl === null) return "hsl(var(--surface-0))";
    const intensity = Math.min(Math.abs(pnl) / maxAbs, 1);
    const alpha = 0.2 + intensity * 0.8;
    return pnl >= 0
      ? `hsla(var(--bull), ${alpha})`
      : `hsla(var(--bear), ${alpha})`;
  }

  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="section-label flex items-center gap-1.5">
          <Calendar className="w-3 h-3" />
          P&L Calendar
        </span>
      </div>
      <div className="p-4 overflow-x-auto">
        <div className="flex gap-0.5 min-w-max">
          {/* Day labels */}
          <div className="flex flex-col gap-0.5 mr-1">
            <div className="h-4" />
            {DAYS.map((d) => (
              <div
                key={d}
                className="h-3 flex items-center text-[9px] font-mono text-muted-foreground/60 w-6"
              >
                {d.slice(0, 1)}
              </div>
            ))}
          </div>
          {/* Weeks */}
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-0.5">
              {/* Month label (first day of week = Sunday) */}
              <div className="h-4 flex items-end pb-0.5">
                {week[0].date.slice(8, 10) === "01" || wi === 0 ? (
                  <span className="text-[9px] font-mono text-muted-foreground/60">
                    {new Date(week[0].date).toLocaleString("default", { month: "short" })}
                  </span>
                ) : null}
              </div>
              {week.map((day, di) => (
                <div
                  key={di}
                  title={
                    day.pnl != null
                      ? `${day.date}: ${formatPrice(day.pnl)}`
                      : day.date
                  }
                  className="w-3 h-3 rounded-[2px] border border-border/30 cursor-default transition-opacity hover:opacity-80"
                  style={{ background: cellColor(day.pnl) }}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-2 mt-3">
          <span className="text-[9px] font-mono text-muted-foreground/60">Less</span>
          {[0.2, 0.45, 0.65, 0.85, 1].map((a, i) => (
            <div
              key={i}
              className="w-3 h-3 rounded-[2px]"
              style={{ background: `hsla(var(--bull), ${a})` }}
            />
          ))}
          <span className="text-[9px] font-mono text-muted-foreground/60">More</span>
          <span className="text-[9px] font-mono text-muted-foreground/40 ml-3">Red = loss</span>
        </div>
      </div>
    </div>
  );
}

/* ─── Strategy Breakdown ─────────────────────────────────────────────────── */
function StrategyBreakdown({ stats }: { stats: JournalStats }) {
  const data = Object.entries(stats.win_rate_by_strategy).map(([strategy, wr]) => ({
    name: formatStrategy(strategy),
    winRate: Math.round(wr * 10) / 10,
  })).sort((a, b) => b.winRate - a.winRate);

  if (!data.length) return null;

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="section-label flex items-center gap-1.5">
          <BarChart2 className="w-3 h-3" />
          Strategy Breakdown
        </span>
      </div>
      <div className="p-4">
        <ResponsiveContainer width="100%" height={Math.max(data.length * 28, 80)}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
          >
            <XAxis
              type="number"
              domain={[0, 100]}
              tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${v}%`}
            />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))", fontFamily: "monospace" }}
              tickLine={false}
              axisLine={false}
              width={110}
            />
            <Tooltip
              contentStyle={{
                background: "hsl(var(--surface-0))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 4,
                fontSize: 11,
                fontFamily: "monospace",
              }}
              formatter={(v: number) => [`${v}%`, "Win Rate"]}
            />
            <Bar dataKey="winRate" radius={[0, 2, 2, 0]}>
              {data.map((entry, i) => (
                <Cell
                  key={i}
                  fill={entry.winRate >= 50 ? "hsl(var(--bull))" : "hsl(var(--bear))"}
                  opacity={0.85}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ─── Best / Worst Trade ─────────────────────────────────────────────────── */
function BestWorstTrades({
  stats,
  entries,
}: {
  stats: JournalStats;
  entries: JournalEntry[];
}) {
  const best = entries.find((e) => e.pnl_usd === stats.best_trade_pnl);
  const worst = entries.find((e) => e.pnl_usd === stats.worst_trade_pnl);

  if (!best && !worst) return null;

  return (
    <div className="grid grid-cols-2 gap-4">
      {best && (
        <div className="panel border-[hsl(var(--bull))]">
          <div className="panel-header flex items-center gap-2">
            <Trophy className="w-3 h-3 text-bull" />
            <span className="section-label text-bull">Best Trade</span>
          </div>
          <div className="p-4 flex items-center justify-between">
            <div>
              <div className="text-lg font-black font-mono">{best.symbol}</div>
              <div className="text-2xs font-mono text-muted-foreground">
                {formatDate(best.entry_date)}
                {best.strategy_type ? ` · ${formatStrategy(best.strategy_type)}` : ""}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xl font-black font-mono text-bull">
                {formatPrice(best.pnl_usd!)}
              </div>
              {best.pnl_pct != null && (
                <div className="text-2xs font-mono text-bull">
                  +{best.pnl_pct.toFixed(1)}%
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {worst && (
        <div className="panel border-[hsl(var(--bear))]">
          <div className="panel-header flex items-center gap-2">
            <Skull className="w-3 h-3 text-bear" />
            <span className="section-label text-bear">Worst Trade</span>
          </div>
          <div className="p-4 flex items-center justify-between">
            <div>
              <div className="text-lg font-black font-mono">{worst.symbol}</div>
              <div className="text-2xs font-mono text-muted-foreground">
                {formatDate(worst.entry_date)}
                {worst.strategy_type ? ` · ${formatStrategy(worst.strategy_type)}` : ""}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xl font-black font-mono text-bear">
                {formatPrice(worst.pnl_usd!)}
              </div>
              {worst.pnl_pct != null && (
                <div className="text-2xs font-mono text-bear">
                  {worst.pnl_pct.toFixed(1)}%
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Trade Card ─────────────────────────────────────────────────────────── */
function TradeCard({
  entry,
  onReview,
  isReviewing,
}: {
  entry: JournalEntry;
  onReview: (id: string) => void;
  isReviewing: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const tags = autoTags(entry);

  return (
    <div
      className={cn(
        "panel transition-all duration-200",
        entry.outcome === "win" && "border-l-2 border-l-[hsl(var(--bull))]",
        entry.outcome === "loss" && "border-l-2 border-l-[hsl(var(--bear))]"
      )}
    >
      {/* Card header */}
      <div className="p-4 flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-lg font-black font-mono tracking-tighter">{entry.symbol}</span>
            {entry.outcome && (
              <span className={cn("badge", OUTCOME_BADGE[entry.outcome] ?? "badge-muted")}>
                {entry.outcome}
              </span>
            )}
            {entry.strategy_type && (
              <span className="badge badge-muted">{formatStrategy(entry.strategy_type)}</span>
            )}
            {entry.ai_review && (
              <span className="badge badge-accent flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" />
                AI Reviewed
              </span>
            )}
          </div>
          <div className="text-2xs font-mono text-muted-foreground">
            {formatDate(entry.entry_date)}
            {entry.hold_duration_days != null && ` · ${entry.hold_duration_days}d hold`}
          </div>
        </div>

        {/* P&L */}
        <div className="text-right shrink-0">
          {entry.pnl_usd != null && (
            <div className={cn("text-xl font-black font-mono tabular-nums", pnlColor(entry.pnl_usd))}>
              {formatPrice(entry.pnl_usd)}
            </div>
          )}
          {entry.pnl_pct != null && (
            <div className={cn("text-2xs font-mono", pnlColor(entry.pnl_pct))}>
              {entry.pnl_pct >= 0 ? "+" : ""}{entry.pnl_pct.toFixed(1)}%
            </div>
          )}
        </div>
      </div>

      {/* Tags */}
      {tags.length > 0 && (
        <div className="px-4 pb-3 flex flex-wrap gap-1">
          {tags.map((t) => (
            <span key={t} className="badge badge-muted flex items-center gap-0.5 text-[10px]">
              <Tag className="w-2 h-2" />
              {t}
            </span>
          ))}
        </div>
      )}

      {/* Thesis snippet */}
      {entry.thesis && (
        <div className="px-4 pb-3">
          <p className="text-2xs font-mono text-muted-foreground line-clamp-2">{entry.thesis}</p>
        </div>
      )}

      {/* Action bar */}
      <div className="px-4 pb-3 flex items-center gap-2 border-t border-border pt-3">
        {!entry.ai_review ? (
          <button
            onClick={() => onReview(entry.id)}
            disabled={isReviewing}
            className="btn-secondary h-6 text-2xs"
          >
            {isReviewing ? (
              <RefreshCw className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            AI Review
          </button>
        ) : (
          <span className="text-2xs font-mono text-[hsl(var(--accent))] flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5" />
            Reviewed
          </span>
        )}
        <button
          onClick={() => setExpanded((v) => !v)}
          className="btn-ghost h-6 text-2xs ml-auto"
        >
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          {expanded ? "Collapse" : "Details"}
        </button>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="border-t border-border p-4 space-y-4 bg-[hsl(var(--surface-0))]">
          {/* P&L metrics */}
          {(entry.actual_entry_price || entry.planned_entry_price) && (
            <div className="grid grid-cols-3 gap-2">
              {entry.actual_entry_price != null && (
                <MiniStat label="Entry" value={formatPrice(entry.actual_entry_price)} />
              )}
              {entry.planned_max_loss != null && (
                <MiniStat label="Max Loss" value={formatPrice(entry.planned_max_loss)} cls="text-bear" />
              )}
              {entry.planned_profit_target != null && (
                <MiniStat label="Target" value={formatPrice(entry.planned_profit_target)} cls="text-bull" />
              )}
            </div>
          )}

          {entry.what_went_right && (
            <div>
              <div className="text-2xs font-bold text-bull uppercase tracking-widest mb-1 flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                What Went Right
              </div>
              <p className="text-xs font-mono text-foreground/80">{entry.what_went_right}</p>
            </div>
          )}

          {entry.what_went_wrong && (
            <div>
              <div className="text-2xs font-bold text-bear uppercase tracking-widest mb-1 flex items-center gap-1">
                <TrendingDown className="w-3 h-3" />
                What Went Wrong
              </div>
              <p className="text-xs font-mono text-foreground/80">{entry.what_went_wrong}</p>
            </div>
          )}

          {entry.lessons_learned && (
            <div>
              <div className="section-label mb-1">Lessons Learned</div>
              <p className="text-xs font-mono text-foreground/80">{entry.lessons_learned}</p>
            </div>
          )}

          {entry.user_notes && (
            <div>
              <div className="section-label mb-1">Notes</div>
              <p className="text-xs font-mono text-foreground/80">{entry.user_notes}</p>
            </div>
          )}

          {/* AI Review */}
          {entry.ai_review && (
            <div className="panel border-[hsl(var(--accent))] overflow-hidden">
              <div className="panel-header flex items-center gap-2">
                <Sparkles className="w-3 h-3 text-[hsl(var(--accent))]" />
                <span className="section-label text-[hsl(var(--accent))]">AI Review</span>
                {entry.ai_review_json?.overall_score != null && (
                  <span className="ml-auto text-sm font-bold font-mono text-[hsl(var(--accent))]">
                    {entry.ai_review_json.overall_score}/100
                  </span>
                )}
              </div>
              <div className="p-3">
                <p className="text-xs font-mono text-foreground/80 leading-relaxed">
                  {entry.ai_review}
                </p>
                {entry.ai_review_json?.suggestions?.length ? (
                  <div className="mt-3 space-y-1">
                    <div className="section-label mb-1">Suggestions</div>
                    {entry.ai_review_json.suggestions.map((s, i) => (
                      <div key={i} className="flex gap-2 text-2xs font-mono text-foreground/70">
                        <span className="text-[hsl(var(--accent))] shrink-0">→</span>
                        <span>{s}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Filter Bar ─────────────────────────────────────────────────────────── */
type SortKey = "date" | "pnl" | "strategy";
type FilterOutcome = TradeOutcome | "all";

function FilterBar({
  filter,
  setFilter,
  sort,
  setSort,
  sortDir,
  toggleSortDir,
}: {
  filter: FilterOutcome;
  setFilter: (v: FilterOutcome) => void;
  sort: SortKey;
  setSort: (v: SortKey) => void;
  sortDir: "asc" | "desc";
  toggleSortDir: () => void;
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Filter className="w-3 h-3 text-muted-foreground shrink-0" />
      <div className="flex gap-1">
        {(["all", ...OUTCOMES] as FilterOutcome[]).map((o) => (
          <button
            key={o}
            onClick={() => setFilter(o)}
            className={cn(
              "px-2 h-6 text-2xs font-bold uppercase tracking-widest rounded transition-colors",
              filter === o
                ? "bg-[hsl(var(--accent))] text-[hsl(var(--bg))]"
                : "badge badge-muted hover:bg-surface-2"
            )}
          >
            {o}
          </button>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <span className="text-2xs font-mono text-muted-foreground">Sort:</span>
        {(["date", "pnl", "strategy"] as SortKey[]).map((k) => (
          <button
            key={k}
            onClick={() => setSort(k)}
            className={cn(
              "px-2 h-6 text-2xs font-bold uppercase tracking-widest rounded transition-colors",
              sort === k
                ? "bg-[hsl(var(--accent))] text-[hsl(var(--bg))]"
                : "badge badge-muted"
            )}
          >
            {k}
          </button>
        ))}
        <button onClick={toggleSortDir} className="btn-ghost h-6 w-6 p-0">
          {sortDir === "desc" ? (
            <ChevronDown className="w-3 h-3" />
          ) : (
            <ChevronUp className="w-3 h-3" />
          )}
        </button>
      </div>
    </div>
  );
}

/* ─── Small helpers ──────────────────────────────────────────────────────── */
function Metric({ label, value, cls }: { label: string; value: string; cls: string }) {
  return (
    <div className="text-right">
      <div className="text-2xs font-mono text-muted-foreground">{label}</div>
      <div className={cn("text-sm font-bold font-mono tabular-nums", cls)}>{value}</div>
    </div>
  );
}

function MiniStat({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <div className="panel-inset p-2.5">
      <div className="text-2xs font-mono text-muted-foreground mb-0.5">{label}</div>
      <div className={cn("text-xs font-bold font-mono", cls)}>{value}</div>
    </div>
  );
}

/* ─── CSV Export helper ──────────────────────────────────────────────────── */
function exportCSV(entries: JournalEntry[]) {
  const headers = ["symbol", "strategy_type", "outcome", "entry_date", "pnl_usd", "pnl_pct", "hold_duration_days", "thesis", "user_notes"];
  const rows = entries.map((e) =>
    headers.map((h) => {
      const val = e[h as keyof JournalEntry];
      return val == null ? "" : `"${String(val).replace(/"/g, '""')}"`;
    }).join(",")
  );
  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "trade_journal.csv";
  a.click();
  URL.revokeObjectURL(url);
  toast.success("CSV downloaded");
}

/* ─── Main Page ──────────────────────────────────────────────────────────── */
export default function JournalPage() {
  const qc = useQueryClient();
  const [showNewEntry, setShowNewEntry] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterOutcome>("all");
  const [sort, setSort] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const { data: entriesResp, isLoading } = useQuery({
    queryKey: ["journal", "entries"],
    queryFn: () => journalApi.list({ page_size: 200 }),
  });

  const { data: stats } = useQuery({
    queryKey: ["journal", "stats"],
    queryFn: journalApi.getStats,
  });

  const aiReviewMutation = useMutation({
    mutationFn: (id: string) => journalApi.requestAiReview(id),
    onMutate: (id) => setReviewingId(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["journal"] });
      setReviewingId(null);
      toast.success("AI review complete");
    },
    onError: () => {
      setReviewingId(null);
      toast.error("Review failed");
    },
  });

  const allEntries = entriesResp?.items ?? [];

  const filteredEntries = useMemo(() => {
    let list = allEntries;
    if (filter !== "all") list = list.filter((e) => e.outcome === filter);

    list = [...list].sort((a, b) => {
      let cmp = 0;
      if (sort === "date") cmp = a.entry_date.localeCompare(b.entry_date);
      else if (sort === "pnl") cmp = (a.pnl_usd ?? 0) - (b.pnl_usd ?? 0);
      else if (sort === "strategy")
        cmp = (a.strategy_type ?? "").localeCompare(b.strategy_type ?? "");
      return sortDir === "desc" ? -cmp : cmp;
    });

    return list;
  }, [allEntries, filter, sort, sortDir]);

  return (
    <>
      {showNewEntry && <NewEntryPanel onClose={() => setShowNewEntry(false)} />}

      <div className="flex flex-col h-full overflow-hidden">
        <Topbar title="Trade Journal" subtitle="Document · Analyze · Learn" />

        {/* Top action bar */}
        <div className="flex items-center justify-between border-b border-border bg-[hsl(var(--surface-1))] px-4 h-11 shrink-0">
          <div className="flex items-center gap-2">
            <span className="section-label">
              {entriesResp?.total != null ? `${entriesResp.total} Entries` : "Journal"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportCSV(allEntries)}
              className="btn-secondary h-7 text-2xs"
              disabled={!allEntries.length}
            >
              <Download className="w-3 h-3" />
              Export CSV
            </button>
            <button onClick={() => setShowNewEntry(true)} className="btn-primary h-7 text-2xs">
              <Plus className="w-3 h-3" />
              New Entry
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto p-4 space-y-6">

            {/* Performance Dashboard */}
            {stats && allEntries.length > 0 && (
              <PerformanceDashboard stats={stats} entries={allEntries} />
            )}

            {/* Best / Worst */}
            {stats && allEntries.length > 1 && (
              <BestWorstTrades stats={stats} entries={allEntries} />
            )}

            {/* P&L Calendar */}
            {allEntries.length > 0 && <PnLCalendarHeatmap entries={allEntries} />}

            {/* Strategy Breakdown */}
            {stats && Object.keys(stats.win_rate_by_strategy).length > 0 && (
              <StrategyBreakdown stats={stats} />
            )}

            {/* Entries section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="section-label">Trade Entries</h2>
              </div>

              <FilterBar
                filter={filter}
                setFilter={setFilter}
                sort={sort}
                setSort={setSort}
                sortDir={sortDir}
                toggleSortDir={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
              />

              {isLoading ? (
                <div className="flex items-center justify-center h-32">
                  <RefreshCw className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : !filteredEntries.length ? (
                <div className="panel p-10 text-center space-y-3">
                  <p className="text-2xs font-mono text-muted-foreground uppercase tracking-widest">
                    {filter !== "all" ? `No ${filter} trades` : "No entries yet"}
                  </p>
                  {filter === "all" && (
                    <button
                      onClick={() => setShowNewEntry(true)}
                      className="btn-secondary text-2xs h-7 mx-auto"
                    >
                      <Plus className="w-3 h-3" />
                      Add First Entry
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredEntries.map((entry) => (
                    <TradeCard
                      key={entry.id}
                      entry={entry}
                      onReview={(id) => aiReviewMutation.mutate(id)}
                      isReviewing={reviewingId === entry.id}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
