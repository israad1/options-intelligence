"use client";

import { useState, useMemo, useCallback, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  SlidersHorizontal,
  TrendingUp,
  TrendingDown,
  Minus,
  Zap,
  Clock,
  BarChart2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertTriangle,
  Sparkles,
  Target,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { BarChart, Bar, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { Topbar } from "@/components/layout/topbar";
import { ScoreRing } from "@/components/common/score-ring";
import { recommendationsApi } from "@/lib/api/recommendations";
import { useWatchlistStore } from "@/lib/stores";
import {
  cn,
  formatPrice,
  formatStrategy,
  directionBadgeClass,
  pnlColor,
  timeAgo,
  formatPct,
} from "@/lib/utils";
import type { Recommendation, Direction } from "@/lib/types";

// ── Constants ─────────────────────────────────────────────────────────────────
const PAGE_SIZE = 15;

const STRATEGY_OPTIONS = [
  { value: "", label: "All Strategies" },
  { value: "bull_put_spread", label: "Bull Put Spread" },
  { value: "bear_call_spread", label: "Bear Call Spread" },
  { value: "iron_condor", label: "Iron Condor" },
  { value: "bull_call_spread", label: "Bull Call Spread" },
  { value: "bear_put_spread", label: "Bear Put Spread" },
  { value: "long_straddle", label: "Long Straddle" },
  { value: "short_strangle", label: "Short Strangle" },
  { value: "covered_call", label: "Covered Call" },
  { value: "cash_secured_put", label: "Cash-Secured Put" },
  { value: "long_call", label: "Long Call" },
  { value: "long_put", label: "Long Put" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function confidenceTierClass(score: number) {
  if (score >= 75) return "bg-[hsl(var(--bull)/0.06)] border-l-2 border-l-[hsl(var(--bull)/0.5)]";
  if (score >= 50) return "border-l-2 border-l-transparent";
  return "opacity-60 border-l-2 border-l-transparent";
}

function freshnessInfo(createdAt: string): { label: string; fresh: boolean; stale: boolean } {
  const ageMs = Date.now() - new Date(createdAt).getTime();
  const ageHours = ageMs / (1000 * 60 * 60);
  if (ageHours < 1) return { label: "Fresh", fresh: true, stale: false };
  if (ageHours < 6) return { label: `${Math.floor(ageHours)}h ago`, fresh: false, stale: false };
  if (ageHours < 24) return { label: `${Math.floor(ageHours)}h old`, fresh: false, stale: false };
  return { label: `${Math.floor(ageHours / 24)}d old`, fresh: false, stale: true };
}

function DirectionIcon({ direction }: { direction: Direction }) {
  if (direction === "bullish") return <TrendingUp className="w-3.5 h-3.5 text-[hsl(var(--bull))]" />;
  if (direction === "bearish") return <TrendingDown className="w-3.5 h-3.5 text-[hsl(var(--bear))]" />;
  return <Minus className="w-3.5 h-3.5 text-[hsl(var(--foreground-2))]" />;
}

// ── Score Distribution Histogram ──────────────────────────────────────────────
function ScoreHistogram({ items }: { items: Recommendation[] }) {
  const bins = useMemo(() => {
    const b = [
      { range: "0–25", count: 0, fill: "hsl(var(--bear))" },
      { range: "25–50", count: 0, fill: "hsl(var(--amber))" },
      { range: "50–75", count: 0, fill: "hsl(var(--foreground-2))" },
      { range: "75–100", count: 0, fill: "hsl(var(--bull))" },
    ];
    for (const r of items) {
      const s = r.confidence_score;
      if (s < 25) b[0].count++;
      else if (s < 50) b[1].count++;
      else if (s < 75) b[2].count++;
      else b[3].count++;
    }
    return b;
  }, [items]);

  const total = items.length;

  return (
    <div className="flex items-end gap-2">
      <span className="section-label text-[hsl(var(--foreground-2))] shrink-0">Score dist.</span>
      <div className="flex items-end gap-1 h-8 flex-1 min-w-[100px]">
        {bins.map((b) => {
          const pct = total > 0 ? (b.count / total) * 100 : 0;
          return (
            <div key={b.range} className="flex flex-col items-center gap-0.5 flex-1 group relative">
              <div
                className="w-full rounded-sm min-h-[2px] transition-all duration-300"
                style={{
                  height: `${Math.max(4, pct * 0.28)}px`,
                  backgroundColor: b.fill,
                  opacity: b.count === 0 ? 0.2 : 0.8,
                }}
              />
              <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 hidden group-hover:flex flex-col items-center z-10 pointer-events-none">
                <div className="bg-[hsl(var(--surface-0))] border border-white/10 rounded px-2 py-1 text-[10px] whitespace-nowrap shadow-lg">
                  {b.range}: <strong>{b.count}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex gap-2 shrink-0">
        {bins.map((b) => (
          <span key={b.range} className="text-[10px] tabular-nums" style={{ color: b.fill, opacity: 0.9 }}>
            {b.count}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Factor Bar (inline mini bar) ──────────────────────────────────────────────
function FactorBar({ label, score }: { label: string; score: number }) {
  const color =
    score >= 70
      ? "hsl(var(--bull))"
      : score >= 45
      ? "hsl(var(--amber))"
      : "hsl(var(--bear))";

  return (
    <div className="flex items-center gap-1.5 min-w-0">
      <span className="text-[10px] text-[hsl(var(--foreground-2))] shrink-0 w-7 truncate">{label}</span>
      <div className="flex-1 h-1 rounded-full bg-white/5 overflow-hidden min-w-[36px]">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${score}%`, backgroundColor: color }}
        />
      </div>
      <span className="text-[10px] tabular-nums shrink-0 w-5 text-right" style={{ color }}>
        {Math.round(score)}
      </span>
    </div>
  );
}

// ── Best Setup Banner ─────────────────────────────────────────────────────────
function BestSetupBanner({ rec }: { rec: Recommendation }) {
  const freshness = freshnessInfo(rec.created_at);
  return (
    <div className="relative overflow-hidden rounded-xl border border-[hsl(var(--bull)/0.3)] bg-[hsl(var(--bull)/0.05)] p-4 mb-4">
      {/* glow pulse */}
      <div className="absolute inset-0 rounded-xl animate-pulse pointer-events-none" style={{ background: "radial-gradient(ellipse at 20% 50%, hsl(var(--bull)/0.08) 0%, transparent 70%)" }} />
      <div className="relative flex items-center gap-4">
        <div className="flex items-center gap-2 shrink-0">
          <Sparkles className="w-4 h-4 text-[hsl(var(--bull))]" />
          <span className="text-xs font-semibold text-[hsl(var(--bull))] uppercase tracking-wider">Best Setup</span>
        </div>
        <ScoreRing score={rec.confidence_score} size="sm" glow />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-base text-[hsl(var(--foreground))]">{rec.symbol}</span>
            <span className={cn("badge text-[10px]", directionBadgeClass(rec.direction))}>{rec.direction}</span>
            <span className="badge badge-muted text-[10px]">{formatStrategy(rec.strategy_type)}</span>
            {freshness.fresh && (
              <span className="badge text-[10px] text-[hsl(var(--bull))] border-[hsl(var(--bull)/0.4)] bg-[hsl(var(--bull)/0.1)]">
                <Zap className="w-2.5 h-2.5 inline mr-0.5" />Fresh
              </span>
            )}
          </div>
          {rec.summary && (
            <p className="text-xs text-[hsl(var(--foreground-2))] mt-1 line-clamp-1">{rec.summary}</p>
          )}
        </div>
        <div className="hidden sm:flex items-center gap-4 shrink-0 text-right">
          {rec.max_gain_usd != null && (
            <div>
              <div className="text-[10px] text-[hsl(var(--foreground-2))]">Max Gain</div>
              <div className="text-sm font-semibold text-[hsl(var(--bull))]">{formatPrice(rec.max_gain_usd)}</div>
            </div>
          )}
          {rec.max_loss_usd != null && (
            <div>
              <div className="text-[10px] text-[hsl(var(--foreground-2))]">Max Loss</div>
              <div className="text-sm font-semibold text-[hsl(var(--bear))]">{formatPrice(rec.max_loss_usd)}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Feed Row ──────────────────────────────────────────────────────────────────
function FeedRow({ rec }: { rec: Recommendation }) {
  const freshness = freshnessInfo(rec.created_at);

  // Pick top 2 factor scores by weight
  const topFactors = useMemo(() => {
    const factorMap: { label: string; score: number }[] = [
      { label: "IV", score: rec.iv_score * 100 },
      { label: "Tech", score: rec.technical_score * 100 },
      { label: "Liq", score: rec.liquidity_score * 100 },
      { label: "HV", score: rec.hv_iv_score * 100 },
      { label: "Evt", score: (1 - rec.event_risk_score) * 100 },
      { label: "Fit", score: (1 - rec.portfolio_conflict_score) * 100 },
    ];
    return factorMap.sort((a, b) => b.score - a.score).slice(0, 2);
  }, [rec]);

  return (
    <div className={cn("group flex items-center gap-3 px-4 py-3 hover:bg-white/[0.03] transition-colors cursor-pointer", confidenceTierClass(rec.confidence_score))}>
      {/* Score ring */}
      <div className="shrink-0">
        <ScoreRing score={rec.confidence_score} size="sm" />
      </div>

      {/* Symbol + direction */}
      <div className="w-20 shrink-0">
        <div className="flex items-center gap-1.5">
          <DirectionIcon direction={rec.direction} />
          <span className="font-bold text-sm text-[hsl(var(--foreground))]">{rec.symbol}</span>
        </div>
        <div className={cn("text-[10px] font-medium capitalize mt-0.5", {
          "text-[hsl(var(--bull))]": rec.direction === "bullish",
          "text-[hsl(var(--bear))]": rec.direction === "bearish",
          "text-[hsl(var(--foreground-2))]": rec.direction === "neutral",
        })}>
          {rec.direction}
        </div>
      </div>

      {/* Strategy */}
      <div className="flex-1 min-w-0 hidden sm:block">
        <span className="badge badge-muted text-[10px] truncate max-w-full">{formatStrategy(rec.strategy_type)}</span>
        {rec.summary && (
          <p className="text-[11px] text-[hsl(var(--foreground-2))] mt-1 line-clamp-1 pr-2">{rec.summary}</p>
        )}
      </div>

      {/* Factor bars */}
      <div className="hidden lg:flex flex-col gap-1 w-32 shrink-0">
        {topFactors.map((f) => (
          <FactorBar key={f.label} label={f.label} score={f.score} />
        ))}
      </div>

      {/* Max gain / loss */}
      <div className="hidden md:flex items-center gap-4 shrink-0">
        <div className="text-right">
          <div className="text-[10px] text-[hsl(var(--foreground-2))]">Max Gain</div>
          <div className={cn("text-xs font-semibold tabular-nums", pnlColor(rec.max_gain_usd))}>
            {rec.max_gain_usd != null ? formatPrice(rec.max_gain_usd) : "—"}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-[hsl(var(--foreground-2))]">Max Loss</div>
          <div className="text-xs font-semibold tabular-nums text-[hsl(var(--bear))]">
            {rec.max_loss_usd != null ? formatPrice(rec.max_loss_usd) : "—"}
          </div>
        </div>
      </div>

      {/* Freshness + time */}
      <div className="shrink-0 text-right flex flex-col items-end gap-1">
        {freshness.fresh && (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[hsl(var(--bull))]">
            <Zap className="w-2.5 h-2.5" />Fresh
          </span>
        )}
        {freshness.stale && (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[hsl(var(--bear))]">
            <AlertTriangle className="w-2.5 h-2.5" />Stale
          </span>
        )}
        {!freshness.fresh && !freshness.stale && (
          <span className="text-[10px] text-[hsl(var(--foreground-2))]">{freshness.label}</span>
        )}
        <span className="text-[10px] text-[hsl(var(--foreground-2))]">{timeAgo(rec.created_at)}</span>
      </div>
    </div>
  );
}

// ── Auto-scan Progress ────────────────────────────────────────────────────────
function AutoScanProgress({
  total,
  done,
  current,
}: {
  total: number;
  done: number;
  current: string;
}) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="panel-glow rounded-lg p-3 mb-4 flex items-center gap-3">
      <RefreshCw className="w-4 h-4 text-[hsl(var(--accent))] animate-spin shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-[hsl(var(--foreground))]">
            Scanning <strong>{current}</strong>
          </span>
          <span className="text-[10px] text-[hsl(var(--foreground-2))] tabular-nums">
            {done}/{total} · {pct}%
          </span>
        </div>
        <div className="h-1 bg-white/5 rounded-full overflow-hidden">
          <div
            className="h-full bg-[hsl(var(--accent))] rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}

// ── Empty State ───────────────────────────────────────────────────────────────
function EmptyState({ hasFilters, onClear }: { hasFilters: boolean; onClear: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-6 text-center px-4">
      <div className="relative">
        <div className="w-24 h-24 rounded-full bg-[hsl(var(--surface-0))] flex items-center justify-center">
          <Target className="w-10 h-10 text-[hsl(var(--foreground-2))]" />
        </div>
        <div className="absolute -top-1 -right-1 w-8 h-8 rounded-full bg-[hsl(var(--accent)/0.15)] border border-[hsl(var(--accent)/0.3)] flex items-center justify-center">
          <Sparkles className="w-4 h-4 text-[hsl(var(--accent))]" />
        </div>
      </div>
      {hasFilters ? (
        <>
          <div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">No signals match your filters</h3>
            <p className="text-sm text-[hsl(var(--foreground-2))] mt-1 max-w-xs">
              Try widening your criteria or lowering the minimum score threshold.
            </p>
          </div>
          <button
            onClick={onClear}
            className="px-4 py-2 rounded-lg bg-[hsl(var(--accent))] text-white text-sm font-medium hover:opacity-90 transition-opacity"
          >
            Clear Filters
          </button>
        </>
      ) : (
        <>
          <div>
            <h3 className="text-lg font-semibold text-[hsl(var(--foreground))]">No signals yet</h3>
            <p className="text-sm text-[hsl(var(--foreground-2))] mt-1 max-w-xs">
              Add symbols to your watchlist and run a scan to discover high-confidence options setups.
            </p>
          </div>
          <div className="flex gap-3">
            <a
              href="/watchlist"
              className="px-4 py-2 rounded-lg border border-white/10 text-sm font-medium text-[hsl(var(--foreground))] hover:bg-white/5 transition-colors"
            >
              Add symbols
            </a>
            <a
              href="/scan"
              className="px-4 py-2 rounded-lg bg-[hsl(var(--accent))] text-white text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Run a scan
            </a>
          </div>
        </>
      )}
    </div>
  );
}

// ── Sort Button ───────────────────────────────────────────────────────────────
type SortKey = "score" | "time" | "gain";

function SortButton({
  label,
  sortKey,
  active,
  dir,
  onClick,
}: {
  label: string;
  sortKey: SortKey;
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border transition-all",
        active
          ? "border-[hsl(var(--accent)/0.5)] bg-[hsl(var(--accent)/0.1)] text-[hsl(var(--accent))]"
          : "border-white/8 text-[hsl(var(--foreground-2))] hover:text-[hsl(var(--foreground))] hover:border-white/15"
      )}
    >
      {label}
      {active ? (
        dir === "desc" ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />
      ) : (
        <ArrowUpDown className="w-3 h-3 opacity-40" />
      )}
    </button>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function FeedPage() {
  // Filters
  const [directionFilter, setDirectionFilter] = useState<Direction | "">("");
  const [strategyFilter, setStrategyFilter] = useState("");
  const [minScore, setMinScore] = useState(0);
  const [symbolSearch, setSymbolSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("score");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  // Auto-scan state
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState({ done: 0, total: 0, current: "" });
  const scanAbortRef = useRef(false);

  const { symbols: watchlistSymbols } = useWatchlistStore();

  // Fetch all feed items (server-side filtering by direction/min_score)
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["feed", directionFilter, minScore],
    queryFn: () =>
      recommendationsApi.getFeed({
        page: 1,
        page_size: 200,
        direction: directionFilter || undefined,
        min_confidence: minScore > 0 ? minScore : undefined,
      }),
    staleTime: 30_000,
  });

  const allItems = data?.items ?? [];

  // Client-side filtering + sorting
  const filtered = useMemo(() => {
    let items = [...allItems];

    if (strategyFilter) {
      items = items.filter((r) => r.strategy_type === strategyFilter);
    }
    if (symbolSearch.trim()) {
      const q = symbolSearch.trim().toUpperCase();
      items = items.filter((r) => r.symbol.includes(q));
    }

    items.sort((a, b) => {
      let diff = 0;
      if (sortKey === "score") diff = a.confidence_score - b.confidence_score;
      else if (sortKey === "time") diff = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      else if (sortKey === "gain") diff = (a.max_gain_usd ?? 0) - (b.max_gain_usd ?? 0);
      return sortDir === "desc" ? -diff : diff;
    });

    return items;
  }, [allItems, strategyFilter, symbolSearch, sortKey, sortDir]);

  // Pagination (client-side)
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const clampedPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((clampedPage - 1) * PAGE_SIZE, clampedPage * PAGE_SIZE);
  const bestSetup = filtered[0] ?? null;

  const hasFilters = !!(directionFilter || strategyFilter || symbolSearch || minScore > 0);

  function clearFilters() {
    setDirectionFilter("");
    setStrategyFilter("");
    setMinScore(0);
    setSymbolSearch("");
    setPage(1);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
    setPage(1);
  }

  // Auto-scan all watchlist symbols
  const handleAutoScan = useCallback(async () => {
    if (scanning || watchlistSymbols.length === 0) return;
    setScanning(true);
    scanAbortRef.current = false;
    setScanProgress({ done: 0, total: watchlistSymbols.length, current: "" });

    for (let i = 0; i < watchlistSymbols.length; i++) {
      if (scanAbortRef.current) break;
      const sym = watchlistSymbols[i];
      setScanProgress({ done: i, total: watchlistSymbols.length, current: sym });
      try {
        await recommendationsApi.generate(sym);
      } catch {
        // continue on error
      }
    }

    setScanProgress((p) => ({ ...p, done: p.total, current: "" }));
    setScanning(false);
    refetch();
  }, [scanning, watchlistSymbols, refetch]);

  function stopScan() {
    scanAbortRef.current = true;
  }

  const scoreHistBins = useMemo(() => {
    const b = [
      { name: "0–25", value: 0, fill: "hsl(var(--bear))" },
      { name: "25–50", value: 0, fill: "hsl(var(--amber))" },
      { name: "50–75", value: 0, fill: "hsl(var(--foreground-2))" },
      { name: "75+", value: 0, fill: "hsl(var(--bull))" },
    ];
    for (const r of allItems) {
      const s = r.confidence_score;
      if (s < 25) b[0].value++;
      else if (s < 50) b[1].value++;
      else if (s < 75) b[2].value++;
      else b[3].value++;
    }
    return b;
  }, [allItems]);

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Topbar
        title="Opportunity Feed"
        subtitle="Live-scored options setups across your watchlist"
      />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 py-4 space-y-4">

          {/* ── Filter Bar ─────────────────────────────────────────────────── */}
          <div className="panel-glow rounded-xl p-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* Symbol search */}
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[hsl(var(--foreground-2))]" />
                <input
                  type="text"
                  placeholder="Symbol…"
                  value={symbolSearch}
                  onChange={(e) => { setSymbolSearch(e.target.value); setPage(1); }}
                  className="pl-7 pr-3 py-1.5 text-xs rounded-md border border-white/8 bg-white/[0.04] text-[hsl(var(--foreground))] placeholder-[hsl(var(--foreground-2))] focus:outline-none focus:border-[hsl(var(--accent)/0.5)] w-28"
                />
              </div>

              {/* Direction */}
              <select
                value={directionFilter}
                onChange={(e) => { setDirectionFilter(e.target.value as Direction | ""); setPage(1); }}
                className="text-xs px-2.5 py-1.5 rounded-md border border-white/8 bg-[hsl(var(--surface-0))] text-[hsl(var(--foreground))] focus:outline-none focus:border-[hsl(var(--accent)/0.5)]"
              >
                <option value="">All Directions</option>
                <option value="bullish">Bullish</option>
                <option value="bearish">Bearish</option>
                <option value="neutral">Neutral</option>
              </select>

              {/* Strategy */}
              <select
                value={strategyFilter}
                onChange={(e) => { setStrategyFilter(e.target.value); setPage(1); }}
                className="text-xs px-2.5 py-1.5 rounded-md border border-white/8 bg-[hsl(var(--surface-0))] text-[hsl(var(--foreground))] focus:outline-none focus:border-[hsl(var(--accent)/0.5)]"
              >
                {STRATEGY_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>

              {/* Min score */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[hsl(var(--foreground-2))]">Min score</span>
                <input
                  type="range"
                  min={0}
                  max={90}
                  step={5}
                  value={minScore}
                  onChange={(e) => { setMinScore(Number(e.target.value)); setPage(1); }}
                  className="w-20 h-1 accent-[hsl(var(--accent))]"
                />
                <span className="text-[10px] tabular-nums text-[hsl(var(--accent))] w-5">{minScore > 0 ? minScore : "–"}</span>
              </div>

              <div className="ml-auto flex items-center gap-2">
                {hasFilters && (
                  <button
                    onClick={clearFilters}
                    className="text-[10px] text-[hsl(var(--foreground-2))] hover:text-[hsl(var(--foreground))] underline underline-offset-2"
                  >
                    Clear
                  </button>
                )}
                {/* Auto-scan button */}
                <button
                  onClick={scanning ? stopScan : handleAutoScan}
                  disabled={watchlistSymbols.length === 0}
                  className={cn(
                    "flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md font-medium transition-all",
                    scanning
                      ? "bg-[hsl(var(--bear)/0.15)] border border-[hsl(var(--bear)/0.4)] text-[hsl(var(--bear))] hover:bg-[hsl(var(--bear)/0.2)]"
                      : "bg-[hsl(var(--accent)/0.15)] border border-[hsl(var(--accent)/0.4)] text-[hsl(var(--accent))] hover:bg-[hsl(var(--accent)/0.25)] disabled:opacity-40 disabled:cursor-not-allowed"
                  )}
                >
                  <Zap className={cn("w-3.5 h-3.5", scanning && "animate-pulse")} />
                  {scanning ? "Stop scan" : `Auto-scan all (${watchlistSymbols.length})`}
                </button>

                {/* Refresh */}
                <button
                  onClick={() => refetch()}
                  disabled={isFetching}
                  className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border border-white/8 text-[hsl(var(--foreground-2))] hover:text-[hsl(var(--foreground))] hover:border-white/15 transition-all disabled:opacity-40"
                >
                  <RefreshCw className={cn("w-3 h-3", isFetching && "animate-spin")} />
                  Refresh
                </button>
              </div>
            </div>
          </div>

          {/* ── Stats bar ──────────────────────────────────────────────────── */}
          {allItems.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-4">
                <span className="text-xs text-[hsl(var(--foreground-2))]">
                  <strong className="text-[hsl(var(--foreground))]">{filtered.length}</strong>
                  {filtered.length !== allItems.length ? ` of ${allItems.length}` : ""} signals
                </span>
                <div className="hidden sm:block">
                  <ScoreHistogram items={allItems} />
                </div>
              </div>
              {/* Sort options */}
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[hsl(var(--foreground-2))]" />
                <SortButton label="Score" sortKey="score" active={sortKey === "score"} dir={sortDir} onClick={() => toggleSort("score")} />
                <SortButton label="Time" sortKey="time" active={sortKey === "time"} dir={sortDir} onClick={() => toggleSort("time")} />
                <SortButton label="Gain" sortKey="gain" active={sortKey === "gain"} dir={sortDir} onClick={() => toggleSort("gain")} />
              </div>
            </div>
          )}

          {/* ── Auto-scan progress ─────────────────────────────────────────── */}
          {scanning && (
            <AutoScanProgress
              total={scanProgress.total}
              done={scanProgress.done}
              current={scanProgress.current}
            />
          )}

          {/* ── Best Setup Banner ──────────────────────────────────────────── */}
          {!isLoading && bestSetup && sortKey === "score" && sortDir === "desc" && !hasFilters && (
            <BestSetupBanner rec={bestSetup} />
          )}

          {/* ── Feed list ──────────────────────────────────────────────────── */}
          <div className="panel-glow rounded-xl overflow-hidden">
            {isLoading ? (
              <div className="flex flex-col gap-px">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 px-4 py-3 animate-pulse">
                    <div className="w-9 h-9 rounded-full bg-white/5 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-white/5 rounded w-24" />
                      <div className="h-2.5 bg-white/5 rounded w-48" />
                    </div>
                  </div>
                ))}
              </div>
            ) : pageItems.length === 0 ? (
              <EmptyState hasFilters={hasFilters} onClear={clearFilters} />
            ) : (
              <div className="divide-y divide-white/[0.04]">
                {pageItems.map((rec) => (
                  <FeedRow key={rec.id} rec={rec} />
                ))}
              </div>
            )}
          </div>

          {/* ── Pagination ─────────────────────────────────────────────────── */}
          {!isLoading && totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 py-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={clampedPage === 1}
                className="p-1.5 rounded-md border border-white/8 text-[hsl(var(--foreground-2))] hover:text-[hsl(var(--foreground))] hover:border-white/15 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {/* Page pills */}
              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }).map((_, i) => {
                  const p = i + 1;
                  const isActive = p === clampedPage;
                  // Show first, last, and neighbors of active
                  const show = p === 1 || p === totalPages || Math.abs(p - clampedPage) <= 1;
                  const showEllipsisBefore = p === clampedPage - 2 && clampedPage > 3;
                  const showEllipsisAfter = p === clampedPage + 2 && clampedPage < totalPages - 2;

                  if (showEllipsisBefore || showEllipsisAfter) {
                    return <span key={p} className="text-xs text-[hsl(var(--foreground-2))] px-1">…</span>;
                  }
                  if (!show) return null;

                  return (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={cn(
                        "w-7 h-7 rounded-md text-xs font-medium transition-all",
                        isActive
                          ? "bg-[hsl(var(--accent))] text-white"
                          : "border border-white/8 text-[hsl(var(--foreground-2))] hover:text-[hsl(var(--foreground))] hover:border-white/15"
                      )}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={clampedPage === totalPages}
                className="p-1.5 rounded-md border border-white/8 text-[hsl(var(--foreground-2))] hover:text-[hsl(var(--foreground))] hover:border-white/15 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <span className="text-[10px] text-[hsl(var(--foreground-2))] ml-1">
                Page {clampedPage} of {totalPages}
              </span>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
