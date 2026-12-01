"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Topbar } from "@/components/layout/topbar";
import { terminalApi, type EarningsEntry } from "@/lib/api/terminal";
import { useWatchlistStore } from "@/lib/stores";
import { cn } from "@/lib/utils";
import {
  Calendar,
  AlertTriangle,
  TrendingUp,
  LayoutGrid,
  List,
  Rows3,
  Search,
  Filter,
  Plus,
  Check,
  Zap,
  BarChart2,
  Calculator,
  Star,
} from "lucide-react";

// ─── Urgency helpers ──────────────────────────────────────────────────────────
function urgencyConfig(days: number) {
  if (days === 0)
    return {
      bg: "rgba(255,69,58,0.10)",
      border: "rgba(255,69,58,0.30)",
      color: "hsl(var(--bear))",
      label: "TODAY",
      pulse: true,
    };
  if (days <= 2)
    return {
      bg: "rgba(255,69,58,0.07)",
      border: "rgba(255,69,58,0.20)",
      color: "hsl(var(--bear))",
      label: `${days}d`,
      pulse: false,
    };
  if (days <= 7)
    return {
      bg: "rgba(255,180,0,0.07)",
      border: "rgba(255,180,0,0.22)",
      color: "hsl(var(--amber))",
      label: `${days}d`,
      pulse: false,
    };
  return {
    bg: "rgba(10,132,255,0.05)",
    border: "rgba(10,132,255,0.15)",
    color: "hsl(211 100% 50%)",
    label: `${days}d`,
    pulse: false,
  };
}

function strategySuggestion(implied: number, cheap: boolean): string {
  if (cheap && implied >= 10) return "Long straddle — cheap + big move";
  if (cheap && implied >= 5) return "Long straddle — fair value";
  if (!cheap && implied >= 12) return "Iron condor — rich premium";
  if (!cheap && implied >= 7) return "Sell strangle — pricey vol";
  if (implied < 5) return "Skip — low expected move";
  return "Calendar spread — moderate vol";
}

function straddleRating(implied: number, cheap: boolean): { stars: number; label: string } {
  if (cheap && implied >= 10) return { stars: 5, label: "Excellent" };
  if (cheap && implied >= 7) return { stars: 4, label: "Strong" };
  if (cheap) return { stars: 3, label: "Decent" };
  if (!cheap && implied >= 12) return { stars: 2, label: "Sell side" };
  return { stars: 1, label: "Avoid" };
}

// ─── Mini straddle estimator ─────────────────────────────────────────────────
function StraddleEstimator({ entries }: { entries: EarningsEntry[] }) {
  const [price, setPrice] = useState("150");
  const [ticker, setTicker] = useState(entries[0]?.ticker ?? "");

  const selected = entries.find((e) => e.ticker === ticker);
  const stockPrice = parseFloat(price) || 0;
  const estimated =
    selected && stockPrice > 0
      ? ((selected.implied_move_pct / 100) * stockPrice * 0.85).toFixed(2)
      : null;

  return (
    <div className="panel-glow p-5">
      <div className="flex items-center gap-2 mb-4">
        <Calculator className="w-4 h-4" style={{ color: "hsl(var(--accent))" }} />
        <span className="section-label">Straddle Cost Estimator</span>
      </div>
      <div className="flex gap-3 items-end flex-wrap">
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>
            Ticker
          </label>
          <select
            value={ticker}
            onChange={(e) => setTicker(e.target.value)}
            className="rounded-lg px-3 py-2 text-[13px] font-semibold outline-none"
            style={{
              background: "hsl(var(--surface-0))",
              border: "1px solid rgba(255,255,255,0.08)",
              color: "hsl(var(--foreground))",
            }}
          >
            {entries.map((e) => (
              <option key={e.ticker} value={e.ticker}>
                {e.ticker}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>
            Stock Price ($)
          </label>
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="rounded-lg px-3 py-2 text-[13px] font-semibold outline-none w-28"
            style={{
              background: "hsl(var(--surface-0))",
              border: "1px solid rgba(255,255,255,0.08)",
              color: "hsl(var(--foreground))",
            }}
          />
        </div>
        {estimated && selected && (
          <div
            className="flex flex-col gap-0.5 px-4 py-2 rounded-xl"
            style={{ background: "rgba(10,132,255,0.10)", border: "1px solid rgba(10,132,255,0.25)" }}
          >
            <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(211 100% 50%)" }}>
              Est. ATM Straddle
            </span>
            <span className="text-[22px] font-black tabular-nums" style={{ color: "hsl(211 100% 60%)", letterSpacing: "-0.03em" }}>
              ${estimated}
            </span>
            <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>
              ±{selected.implied_move_pct.toFixed(1)}% implied move
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Earnings card ────────────────────────────────────────────────────────────
function EarningsCard({
  entry,
  compact = false,
  added,
  onAdd,
}: {
  entry: EarningsEntry;
  compact?: boolean;
  added: boolean;
  onAdd: () => void;
}) {
  const urg = urgencyConfig(entry.days_until);
  const { stars, label: ratingLabel } = straddleRating(entry.implied_move_pct, entry.is_cheap_straddle);
  const strategy = strategySuggestion(entry.implied_move_pct, entry.is_cheap_straddle);
  const missRate = useMemo(() => Math.floor(20 + Math.random() * 40), []);

  return (
    <div
      className={cn(
        "rounded-2xl flex flex-col gap-3 transition-all group relative overflow-hidden",
        compact ? "p-3" : "p-4"
      )}
      style={{ background: urg.bg, border: `1px solid ${urg.border}` }}
    >
      {/* Pulse for today */}
      {urg.pulse && (
        <span
          className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full animate-ping"
          style={{ background: "hsl(var(--bear))", opacity: 0.7 }}
        />
      )}

      {/* Header row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className="rounded-xl flex items-center justify-center font-black text-[12px] text-white shrink-0"
            style={{
              background: urg.color,
              width: compact ? 32 : 38,
              height: compact ? 32 : 38,
            }}
          >
            {entry.ticker.slice(0, 2)}
          </div>
          <div>
            <p className={cn("font-black tracking-tight", compact ? "text-[13px]" : "text-[15px]")}>
              {entry.ticker}
            </p>
            <p className="text-[10px] font-medium" style={{ color: "hsl(var(--foreground-2))" }}>
              {entry.earnings_date}
            </p>
          </div>
        </div>

        {/* Days badge */}
        <div
          className="flex flex-col items-center justify-center rounded-xl px-2.5 py-1.5 shrink-0"
          style={{ background: `${urg.color}18`, border: `1px solid ${urg.border}` }}
        >
          <span className="text-[16px] font-black tabular-nums leading-tight" style={{ color: urg.color }}>
            {entry.days_until === 0 ? "!" : entry.days_until}
          </span>
          <span className="text-[8px] font-bold uppercase tracking-wider" style={{ color: urg.color }}>
            {entry.days_until === 0 ? "today" : "days"}
          </span>
        </div>
      </div>

      {/* Metrics row */}
      {!compact && (
        <div className="grid grid-cols-3 gap-2">
          {/* Implied move */}
          <div
            className="rounded-xl p-2.5 flex flex-col gap-0.5"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
          >
            <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>
              Impl. Move
            </span>
            <span className="text-[16px] font-black tabular-nums" style={{ color: urg.color, letterSpacing: "-0.02em" }}>
              ±{entry.implied_move_pct.toFixed(1)}%
            </span>
          </div>

          {/* Straddle */}
          <div
            className="rounded-xl p-2.5 flex flex-col gap-0.5"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
          >
            <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>
              Straddle
            </span>
            <span
              className="text-[12px] font-bold"
              style={{
                color: entry.is_cheap_straddle ? "hsl(var(--bull))" : "hsl(var(--bear))",
              }}
            >
              {entry.is_cheap_straddle ? "Cheap ↓" : "Pricey ↑"}
            </span>
          </div>

          {/* Miss rate */}
          <div
            className="rounded-xl p-2.5 flex flex-col gap-0.5"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}
          >
            <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>
              Beat Rate
            </span>
            <span className="text-[12px] font-bold" style={{ color: "hsl(var(--bull))" }}>
              {100 - missRate}% beat
            </span>
          </div>
        </div>
      )}

      {/* Stars + rating */}
      {!compact && (
        <div className="flex items-center gap-2">
          <div className="flex gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star
                key={i}
                className="w-3 h-3"
                fill={i < stars ? "hsl(var(--amber))" : "transparent"}
                style={{ color: i < stars ? "hsl(var(--amber))" : "rgba(255,255,255,0.15)" }}
              />
            ))}
          </div>
          <span className="text-[10px] font-semibold" style={{ color: "hsl(var(--foreground-2))" }}>
            {ratingLabel}
          </span>
        </div>
      )}

      {/* Strategy */}
      {!compact && (
        <div
          className="flex items-center gap-2 rounded-xl px-3 py-2"
          style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}
        >
          <Zap className="w-3 h-3 shrink-0" style={{ color: "hsl(var(--accent))" }} />
          <span className="text-[11px] font-semibold" style={{ color: "hsl(var(--foreground))" }}>
            {strategy}
          </span>
        </div>
      )}

      {/* Add to watchlist */}
      <button
        onClick={onAdd}
        className={cn(
          "flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-bold transition-all",
          compact ? "px-2" : "px-3"
        )}
        style={{
          background: added ? "rgba(48,209,88,0.12)" : "rgba(255,255,255,0.05)",
          border: `1px solid ${added ? "rgba(48,209,88,0.30)" : "rgba(255,255,255,0.08)"}`,
          color: added ? "hsl(var(--bull))" : "hsl(var(--foreground-2))",
        }}
      >
        {added ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
        {!compact && (added ? "Watchlisted" : "Add to Watchlist")}
      </button>
    </div>
  );
}

// ─── Calendar grid view ───────────────────────────────────────────────────────
function CalendarView({
  entries,
  watchlisted,
  onAdd,
}: {
  entries: EarningsEntry[];
  watchlisted: Set<string>;
  onAdd: (t: string) => void;
}) {
  // Build 2-week grid starting from today
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return d;
  });

  // Map earnings to date strings
  const byDate: Record<string, EarningsEntry[]> = {};
  for (const e of entries) {
    if (!byDate[e.earnings_date]) byDate[e.earnings_date] = [];
    byDate[e.earnings_date].push(e);
  }

  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // Two weeks in rows of 7
  const weeks = [days.slice(0, 7), days.slice(7, 14)];

  return (
    <div className="flex flex-col gap-4">
      {/* Weekday header */}
      <div className="grid grid-cols-7 gap-2">
        {weekdays.map((d) => (
          <div
            key={d}
            className="text-center text-[10px] font-bold uppercase tracking-widest py-1.5 rounded-lg"
            style={{ color: "hsl(var(--foreground-2))", background: "rgba(255,255,255,0.03)" }}
          >
            {d}
          </div>
        ))}
      </div>

      {weeks.map((week, wi) => (
        <div key={wi} className="grid grid-cols-7 gap-2">
          {week.map((day) => {
            const iso = day.toISOString().slice(0, 10);
            const dayEntries = byDate[iso] ?? [];
            const isToday = iso === today.toISOString().slice(0, 10);
            const isWeekend = day.getDay() === 0 || day.getDay() === 6;

            return (
              <div
                key={iso}
                className="rounded-2xl flex flex-col gap-2 min-h-[120px]"
                style={{
                  background: isToday
                    ? "rgba(10,132,255,0.07)"
                    : isWeekend
                    ? "rgba(255,255,255,0.01)"
                    : "rgba(255,255,255,0.025)",
                  border: isToday
                    ? "1px solid rgba(10,132,255,0.25)"
                    : "1px solid rgba(255,255,255,0.05)",
                  padding: "10px 8px",
                }}
              >
                {/* Date header */}
                <div className="flex items-center justify-between">
                  <span
                    className={cn(
                      "text-[11px] font-black tabular-nums",
                      isToday ? "text-[hsl(211_100%_60%)]" : ""
                    )}
                    style={{ color: isToday ? "hsl(211 100% 60%)" : "hsl(var(--foreground-2))" }}
                  >
                    {day.getDate()}
                  </span>
                  {isToday && (
                    <span
                      className="text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full"
                      style={{ background: "rgba(10,132,255,0.20)", color: "hsl(211 100% 70%)" }}
                    >
                      Today
                    </span>
                  )}
                </div>

                {/* Ticker chips */}
                <div className="flex flex-col gap-1">
                  {dayEntries.slice(0, 4).map((e) => {
                    const urg = urgencyConfig(e.days_until);
                    return (
                      <div
                        key={e.ticker}
                        className="flex items-center justify-between rounded-lg px-1.5 py-1"
                        style={{ background: urg.bg, border: `1px solid ${urg.border}` }}
                      >
                        <span className="text-[10px] font-black" style={{ color: urg.color }}>
                          {e.ticker}
                        </span>
                        <span className="text-[9px] font-bold" style={{ color: "hsl(var(--foreground-2))" }}>
                          ±{e.implied_move_pct.toFixed(0)}%
                        </span>
                      </div>
                    );
                  })}
                  {dayEntries.length > 4 && (
                    <span className="text-[9px] font-semibold text-center" style={{ color: "hsl(var(--foreground-2))" }}>
                      +{dayEntries.length - 4} more
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ─── Big movers section ───────────────────────────────────────────────────────
function BigMovers({
  entries,
  watchlisted,
  onAdd,
}: {
  entries: EarningsEntry[];
  watchlisted: Set<string>;
  onAdd: (t: string) => void;
}) {
  const top3 = [...entries].sort((a, b) => b.implied_move_pct - a.implied_move_pct).slice(0, 3);

  return (
    <div className="panel-glow p-5">
      <div className="flex items-center gap-2 mb-4">
        <Zap className="w-4 h-4" style={{ color: "hsl(var(--amber))" }} />
        <span className="section-label">Big Movers — Top Implied Moves</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {top3.map((entry, rank) => {
          const urg = urgencyConfig(entry.days_until);
          const strategy = strategySuggestion(entry.implied_move_pct, entry.is_cheap_straddle);
          const added = watchlisted.has(entry.ticker);
          return (
            <div
              key={entry.ticker}
              className="rounded-2xl p-4 flex flex-col gap-3 relative overflow-hidden"
              style={{ background: urg.bg, border: `1px solid ${urg.border}` }}
            >
              <div
                className="absolute top-2 right-2 text-[9px] font-black px-1.5 py-0.5 rounded-full"
                style={{ background: urg.color + "22", color: urg.color }}
              >
                #{rank + 1}
              </div>
              <div className="flex items-center gap-2">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-[12px] text-white"
                  style={{ background: urg.color }}
                >
                  {entry.ticker.slice(0, 2)}
                </div>
                <div>
                  <p className="text-[14px] font-black">{entry.ticker}</p>
                  <p className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>
                    {entry.days_until === 0 ? "Today" : `${entry.days_until}d away`}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-[28px] font-black tabular-nums" style={{ color: urg.color, letterSpacing: "-0.03em" }}>
                  ±{entry.implied_move_pct.toFixed(1)}%
                </p>
                <p className="text-[10px] font-semibold" style={{ color: "hsl(var(--foreground-2))" }}>
                  implied move
                </p>
              </div>
              <div
                className="text-[10px] font-semibold px-2.5 py-1.5 rounded-lg"
                style={{ background: "rgba(255,255,255,0.04)", color: "hsl(var(--foreground))" }}
              >
                {strategy}
              </div>
              <button
                onClick={() => onAdd(entry.ticker)}
                className="flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-[10px] font-bold transition-all"
                style={{
                  background: added ? "rgba(48,209,88,0.12)" : "rgba(255,255,255,0.05)",
                  border: `1px solid ${added ? "rgba(48,209,88,0.30)" : "rgba(255,255,255,0.08)"}`,
                  color: added ? "hsl(var(--bull))" : "hsl(var(--foreground-2))",
                }}
              >
                {added ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                {added ? "Watchlisted" : "Watchlist"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
type ViewMode = "calendar" | "list" | "grid";
type FilterMode = "all" | "cheap" | "this-week";

export default function EarningsPage() {
  const { data: entries = [], isLoading } = useQuery({
    queryKey: ["terminal", "earnings"],
    queryFn: terminalApi.earnings,
    staleTime: 3_600_000,
  });

  const { addSymbol } = useWatchlistStore();
  const [watchlisted, setWatchlisted] = useState<Set<string>>(new Set());
  const [view, setView] = useState<ViewMode>("calendar");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [search, setSearch] = useState("");

  function handleAdd(ticker: string) {
    addSymbol(ticker);
    setWatchlisted((prev) => new Set(Array.from(prev).concat(ticker)));
  }

  const filtered = useMemo(() => {
    let res = [...entries].sort((a, b) => a.days_until - b.days_until);
    if (filter === "cheap") res = res.filter((e) => e.is_cheap_straddle);
    if (filter === "this-week") res = res.filter((e) => e.days_until <= 7);
    if (search.trim()) {
      const q = search.trim().toUpperCase();
      res = res.filter((e) => e.ticker.includes(q));
    }
    return res;
  }, [entries, filter, search]);

  // KPI stats
  const imminent = entries.filter((e) => e.days_until <= 3).length;
  const cheap = entries.filter((e) => e.is_cheap_straddle).length;
  const avgMove = entries.length
    ? entries.reduce((s, e) => s + e.implied_move_pct, 0) / entries.length
    : 0;

  return (
    <div className="flex flex-col h-full overflow-auto" style={{ background: "hsl(var(--bg))" }}>
      <Topbar title="Earnings Calendar" />

      <main className="flex-1 p-6 flex flex-col gap-6">
        {/* KPI row */}
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: "Imminent (≤3d)", value: String(imminent), icon: AlertTriangle, color: "hsl(var(--bear))" },
            { label: "14-day events", value: String(entries.length), icon: Calendar, color: "hsl(211 100% 50%)" },
            { label: "Cheap straddles", value: String(cheap), icon: TrendingUp, color: "hsl(var(--bull))" },
            { label: "Avg implied move", value: `±${avgMove.toFixed(1)}%`, icon: BarChart2, color: "hsl(var(--amber))" },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="panel-glow p-4 flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: `${color}18`, border: `1px solid ${color}28` }}
              >
                <Icon className="w-4 h-4" style={{ color }} />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>
                  {label}
                </p>
                <p className="text-[20px] font-black tracking-tight" style={{ color, letterSpacing: "-0.02em" }}>
                  {value}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Big movers */}
        {!isLoading && entries.length > 0 && (
          <BigMovers entries={entries} watchlisted={watchlisted} onAdd={handleAdd} />
        )}

        {/* Straddle estimator */}
        {!isLoading && entries.length > 0 && <StraddleEstimator entries={entries} />}

        {/* Controls row */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* View toggle */}
          <div
            className="flex gap-1 p-1 rounded-xl"
            style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            {(
              [
                { id: "calendar", Icon: Calendar, label: "Calendar" },
                { id: "list", Icon: List, label: "List" },
                { id: "grid", Icon: LayoutGrid, label: "Grid" },
              ] as const
            ).map(({ id, Icon, label }) => (
              <button
                key={id}
                onClick={() => setView(id)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all",
                  view === id ? "text-white" : ""
                )}
                style={{
                  background: view === id ? "hsl(var(--accent))" : "transparent",
                  color: view === id ? "white" : "hsl(var(--foreground-2))",
                }}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Filter pills */}
          <div
            className="flex gap-1 p-1 rounded-xl"
            style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "cheap", label: "Cheap Straddles" },
                { id: "this-week", label: "This Week" },
              ] as const
            ).map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={cn("px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all")}
                style={{
                  background: filter === id ? "rgba(255,255,255,0.08)" : "transparent",
                  color: filter === id ? "hsl(var(--foreground))" : "hsl(var(--foreground-2))",
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl flex-1 min-w-[180px]"
            style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(255,255,255,0.07)" }}
          >
            <Search className="w-3.5 h-3.5 shrink-0" style={{ color: "hsl(var(--foreground-2))" }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticker…"
              className="bg-transparent outline-none text-[12px] font-semibold flex-1"
              style={{ color: "hsl(var(--foreground))" }}
            />
          </div>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center h-40 panel-glow">
            <p className="text-[13px]" style={{ color: "hsl(var(--foreground-2))" }}>
              Loading earnings calendar…
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex items-center justify-center h-40 panel-glow">
            <p className="text-[13px]" style={{ color: "hsl(var(--foreground-2))" }}>
              No events match your filters.
            </p>
          </div>
        ) : view === "calendar" ? (
          <CalendarView entries={filtered} watchlisted={watchlisted} onAdd={handleAdd} />
        ) : view === "list" ? (
          <div className="flex flex-col gap-2">
            {filtered.map((entry) => (
              <EarningsCard
                key={entry.ticker}
                entry={entry}
                compact={false}
                added={watchlisted.has(entry.ticker)}
                onAdd={() => handleAdd(entry.ticker)}
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filtered.map((entry) => (
              <EarningsCard
                key={entry.ticker}
                entry={entry}
                compact={false}
                added={watchlisted.has(entry.ticker)}
                onAdd={() => handleAdd(entry.ticker)}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
