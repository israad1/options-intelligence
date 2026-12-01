"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight, Filter, RefreshCw, Zap, BookOpen,
  Plus, X, Bell, ChevronDown, ChevronUp, ExternalLink,
  TrendingUp, TrendingDown, Info, LayoutTemplate, Layers
} from "lucide-react";
import { useState, useCallback, useRef, useMemo } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { formatPrice, formatStrategy, timeAgo, scoreToColor } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ScoreRing, FactorConstellation } from "@/components/common/score-ring";
import { recommendationsApi } from "@/lib/api/recommendations";
import { journalApi } from "@/lib/api/journal";
import { useFeedFilters, useWatchlistStore } from "@/lib/stores";
import type { Recommendation } from "@/lib/types";

const DIRECTION_OPTS = ["all", "bullish", "bearish", "neutral"] as const;

const FACTOR_LABELS: Record<string, string> = {
  iv_score: "IV Rank",
  hv_iv_score: "HV/IV",
  technical_score: "Technical",
  liquidity_score: "Liquidity",
  event_risk_score: "Event Risk",
  portfolio_conflict_score: "Portfolio Fit",
};

const MOCK_EXAMPLES: Recommendation[] = [
  {
    id: "mock-1",
    symbol: "NVDA",
    direction: "bullish",
    strategy_type: "bull_put_spread",
    confidence_score: 92,
    iv_score: 85,
    hv_iv_score: 88,
    technical_score: 95,
    liquidity_score: 100,
    event_risk_score: 80,
    portfolio_conflict_score: 90,
    target_price: 135.0,
    invalidation_price: 110.0,
    expected_move_pct: 8.5,
    size_pct: 5.0,
    max_loss_usd: 850,
    max_gain_usd: 400,
    status: "active",
    summary: "NVDA shows exceptional relative strength breaking out of a 4-week consolidation. High IV enables a credit spread below massive support block.",
    explanation_json: {
      bullish_factors: ["Volume > 150% 10d avg", "MACD crossover on Daily", "Unusual Call Flow detected"],
      bearish_factors: ["Overbought RSI > 75"],
      risks: ["Sector-wide semi rotation risk"],
      strategy_rationale: "IV Rank is 85th percentile. Credit spread minimizes volatility crush while defining risk.",
      sizing_rationale: "High confidence strictly caps risk at 5% allocated portfolio weight.",
      summary: "NVDA shows exceptional relative strength breaking out of a 4-week consolidation. High IV enables a credit spread below massive support block.",
      comparable_setups: []
    },
    factor_scores: [],
    created_at: new Date().toISOString(),
    delta_impact: null,
    portfolio_impact_score: null,
    engine_version: "2.0",
    previous_confidence_score: null,
    score_delta: null,
    custom_confidence_score: null,
    custom_profile_id: null,
  },
  {
    id: "mock-2",
    symbol: "AAPL",
    direction: "bearish",
    strategy_type: "iron_condor",
    confidence_score: 88,
    iv_score: 92,
    hv_iv_score: 90,
    technical_score: 80,
    liquidity_score: 100,
    event_risk_score: 75,
    portfolio_conflict_score: 90,
    target_price: 175.0,
    invalidation_price: 190.0,
    expected_move_pct: 2.5,
    size_pct: 3.5,
    max_loss_usd: 450,
    max_gain_usd: 300,
    status: "active",
    summary: "AAPL is range-bound post-earnings. Extremely high IV crush expected. Iron Condor takes advantage of sideways price decay.",
    explanation_json: {
      bullish_factors: ["Support held at $170 SMA"],
      bearish_factors: ["Lower highs formed dynamically", "Call resistance thick at $180"],
      risks: ["Unexpected product announcement"],
      strategy_rationale: "Pricing is in a deep consolidation channel. Delta neutral Iron Condor isolates theta decay.",
      sizing_rationale: "Standard 3.5% allocation for neutral delta structures.",
      summary: "AAPL is range-bound post-earnings. Extremely high IV crush expected. Iron Condor takes advantage of sideways price decay.",
      comparable_setups: []
    },
    factor_scores: [],
    created_at: new Date().toISOString(),
    delta_impact: null,
    portfolio_impact_score: null,
    engine_version: "2.0",
    previous_confidence_score: null,
    score_delta: null,
    custom_confidence_score: null,
    custom_profile_id: null,
  },
];

export function StarterGuide({ onScanAll }: { onScanAll: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center p-8 max-w-4xl mx-auto w-full animate-in fade-in slide-in-from-bottom-6 duration-700">
      <div className="text-center mb-10 space-y-3">
        <h2 className="text-3xl font-extrabold tracking-tight text-neutral-900">
          Welcome to <span className="text-[#0071E3]">Options Intelligence</span>
        </h2>
        <p className="text-[15px] font-medium text-neutral-500 max-w-lg mx-auto">
          AI-driven market scanning. Let our agent analyze fundamentals, Greeks, and flow to generate high-probability trading structures.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mb-12">
        <div className="flex flex-col items-center text-center p-6 rounded-3xl panel">
          <div className="w-12 h-12 rounded-full bg-[rgba(0,113,227,0.08)] text-[hsl(var(--accent))] flex items-center justify-center mb-4 shadow-[var(--shadow-neu-sm)]"><Layers className="w-6 h-6" /></div>
          <h3 className="text-sm font-bold text-foreground tracking-tight mb-2">1. Build Watchlist</h3>
          <p className="text-xs font-medium text-[hsl(var(--foreground-2))] leading-relaxed">Add tickers to your global watchlist to monitor your favorite equities.</p>
        </div>
        <div className="flex flex-col items-center text-center p-6 rounded-3xl panel">
          <div className="w-12 h-12 rounded-full bg-[rgba(0,113,227,0.08)] text-[hsl(var(--accent))] flex items-center justify-center mb-4 shadow-[var(--shadow-neu-sm)]"><Zap className="w-6 h-6" /></div>
          <h3 className="text-sm font-bold text-foreground tracking-tight mb-2">2. AI Scans Fundamentals</h3>
          <p className="text-xs font-medium text-[hsl(var(--foreground-2))] leading-relaxed">Trigger a multi-threaded LLM analysis measuring IV, momentum, and flow.</p>
        </div>
        <div className="flex flex-col items-center text-center p-6 rounded-3xl panel">
          <div className="w-12 h-12 rounded-full bg-[rgba(33,139,77,0.09)] text-[hsl(var(--bull))] flex items-center justify-center mb-4 shadow-[var(--shadow-neu-sm)]"><LayoutTemplate className="w-6 h-6" /></div>
          <h3 className="text-sm font-bold text-foreground tracking-tight mb-2">3. Execute Trade</h3>
          <p className="text-xs font-medium text-[hsl(var(--foreground-2))] leading-relaxed">Review the structured strategy and instantly route the order to your broker.</p>
        </div>
      </div>

      <button 
        onClick={onScanAll}
        className="h-14 px-10 rounded-full bg-[#0071E3] hover:bg-[#0071E3]/90 text-white font-bold tracking-wide shadow-lg shadow-blue-500/20 transition-all hover:scale-105 active:scale-95 mb-16 flex items-center gap-2"
      >
        <Zap className="w-5 h-5" /> Execute First Scan
      </button>

      <div className="w-full">
        <div className="flex items-center gap-2 mb-4 px-2">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          <h3 className="text-[13px] font-bold uppercase tracking-widest text-neutral-700">Interactive Examples</h3>
        </div>
        <p className="text-[13px] font-medium text-neutral-500 mb-4 px-2">
          Click these mock outputs below to see how the AI breaks down a complex strategy recommendation.
        </p>
        <div className="panel rounded-3xl overflow-hidden shadow-[var(--shadow-neu-flat)]">
          <table className="data-table w-full">
            <tbody>
              {MOCK_EXAMPLES.map((rec) => (
                <ExpandableRow key={rec.id} rec={rec} isTop={false} onLog={() => {}} />
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ─── Quick-log modal ────────────────────────────────────────────────────────── */
function QuickLogModal({
  rec,
  onClose,
}: {
  rec: Recommendation;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const router = useRouter();
  const [notes, setNotes] = useState(rec.summary ?? "");
  const [size, setSize] = useState(rec.size_pct.toFixed(1));

  const createMutation = useMutation({
    mutationFn: () =>
      journalApi.create({
        symbol: rec.symbol,
        strategy_type: rec.strategy_type,
        recommendation_id: rec.id,
        thesis: notes,
        planned_size: Number(size),
        planned_max_loss: rec.max_loss_usd ?? undefined,
        planned_profit_target: rec.max_gain_usd ?? undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["journal"] });
      toast.success(`${rec.symbol} logged to journal`);
      onClose();
      router.push("/journal");
    },
    onError: () => toast.error("Failed to log entry"),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="glass-raised w-full max-w-md mx-4 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-black/[0.04]">
          <span className="text-[13px] font-semibold tracking-wide text-neutral-800">Log Trade</span>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-black/5 text-neutral-500 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-5">
          {/* Symbol + strategy */}
          <div className="flex items-center gap-3">
            <span className="text-xl font-bold font-mono tracking-tight text-neutral-900">{rec.symbol}</span>
            <span className={cn("px-2 py-0.5 rounded-full text-[10px] uppercase font-bold tracking-widest", rec.direction === "bullish" ? "bg-green-100 text-green-700" : rec.direction === "bearish" ? "bg-red-100 text-red-700" : "bg-neutral-100 text-neutral-700")}>
              {rec.direction}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 text-[10px] uppercase font-bold tracking-widest">{formatStrategy(rec.strategy_type)}</span>
          </div>

          {/* Size */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 block mb-1.5">
              Position Size (%)
            </label>
            <input
              type="number"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="w-full h-10 px-3 bg-neutral-50 border border-black/[0.06] rounded-xl text-xs font-semibold focus:outline-none focus:bg-white focus:border-[#0071E3] transition-all"
              step="0.1"
              min="0.1"
              max="100"
            />
          </div>

          {/* Thesis / notes */}
          <div>
            <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 block mb-1.5">
              Thesis / Notes
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full p-3 bg-neutral-50 border border-black/[0.06] rounded-xl text-[11px] font-medium resize-none focus:outline-none focus:bg-white focus:border-[#0071E3] transition-all"
              placeholder="Why are you taking this trade?"
            />
          </div>

          {/* Price levels */}
          <div className="grid grid-cols-3 gap-3 bg-neutral-50 rounded-2xl p-4 border border-black/[0.04]">
            <div>
              <div className="text-[10px] font-semibold text-neutral-500 uppercase tracking-widest mb-1">Max Loss</div>
              <div className="text-[13px] font-bold text-red-500">
                {rec.max_loss_usd ? `-${formatPrice(rec.max_loss_usd)}` : "—"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-neutral-500 uppercase tracking-widest mb-1">Target</div>
              <div className="text-[13px] font-bold text-green-500">
                {rec.max_gain_usd ? formatPrice(rec.max_gain_usd) : "—"}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-neutral-500 uppercase tracking-widest mb-1">Score</div>
              <div className={cn("text-[13px] font-bold", scoreToColor(rec.confidence_score))}>
                {Math.round(rec.confidence_score)}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <button
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending}
              className="flex-1 h-10 flex items-center justify-center gap-2 bg-[#0071E3] hover:bg-[#0071E3]/90 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
            >
              {createMutation.isPending
                ? <RefreshCw className="w-4 h-4 animate-spin" />
                : <BookOpen className="w-4 h-4" />}
              Log to Journal
            </button>
            <button onClick={onClose} className="px-6 h-10 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-semibold transition-colors">
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Watchlist bar ──────────────────────────────────────────────────────────── */
function WatchlistBar({
  onScanAll,
  isScanning,
  onAutoAnalyze,
}: {
  onScanAll: () => void;
  isScanning: boolean;
  onAutoAnalyze: (symbol: string) => void;
}) {
  const { symbols, addSymbol, removeSymbol } = useWatchlistStore();
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [activeScan, setActiveScan] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim()) {
      addSymbol(input.trim());
      setInput("");
    }
  };

  const handlePillClick = async (sym: string) => {
    setActiveScan(sym);
    try {
      await onAutoAnalyze(sym);
    } finally {
      setActiveScan(null);
    }
  };

  return (
    <div className="panel p-3 mb-6 flex flex-col md:flex-row items-center gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
      <div className="flex flex-wrap items-center gap-2 flex-1">
        <div className="px-3 py-1.5 rounded-xl bg-[rgba(0,113,227,0.08)] flex items-center gap-2 mr-2">
          <Zap className="w-3 h-3 text-[hsl(var(--accent))]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-[hsl(var(--accent))]">
            Watchlist Quick-Scan
          </span>
        </div>
        {symbols.map((sym) => (
          <TooltipProvider delayDuration={200} key={sym}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={() => handlePillClick(sym)}
                  disabled={activeScan !== null || isScanning}
                  className={cn(
                    "group flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all duration-200",
                    activeScan === sym 
                      ? "shadow-[var(--shadow-neu-pressed)] bg-[hsl(var(--surface-0))] text-[hsl(var(--accent))]"
                      : "shadow-[var(--shadow-neu-sm)] bg-[hsl(var(--surface-0))] text-foreground hover:shadow-[var(--shadow-neu-flat)] hover:text-[hsl(var(--accent))]"
                  )}
                >
                  {activeScan === sym ? <RefreshCw className="w-3 h-3 animate-spin" /> : <TrendingUp className="w-3 h-3 opacity-60" />}
                  {sym}
                  <X
                    className="w-2.5 h-2.5 text-muted-foreground hover:text-bear transition-colors ml-1"
                    onClick={(e) => { e.stopPropagation(); removeSymbol(sym); }}
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent className="text-[11px] font-semibold tracking-wide">
                Click to instantly AI scan {sym}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ))}

        {/* Add symbol */}
        <form onSubmit={handleAdd} className="flex items-center ml-2">
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
            placeholder="ADD TICKER"
            maxLength={8}
            className="w-28 h-8 px-4 bg-[hsl(var(--surface-1))] shadow-[var(--shadow-neu-pressed)] rounded-full text-[11px] font-bold uppercase tracking-widest text-foreground placeholder:text-muted-foreground/50 focus:outline-none transition-all"
          />
        </form>
      </div>

      {/* Scan all */}
      <button
        onClick={onScanAll}
        disabled={isScanning || symbols.length === 0}
        className="btn-primary h-10 px-6 rounded-xl flex items-center gap-2 min-w-[180px] justify-center"
      >
        {isScanning
          ? <RefreshCw className="w-4 h-4 animate-spin" />
          : <Zap className="w-4 h-4" />}
        <span className="font-bold tracking-tight text-xs">{isScanning ? "SCANNING..." : `SCAN WATCHLIST`}</span>
      </button>
    </div>
  );
}

/* ─── New opportunities banner ───────────────────────────────────────────────── */
function NewOpportunitiesBanner({
  count,
  onRefresh,
}: {
  count: number;
  onRefresh: () => void;
}) {
  return (
    <button
      onClick={onRefresh}
      className="w-full flex items-center justify-center gap-2 py-2 bg-accent-electric/10 border-b-2 border-accent-electric text-accent-electric text-2xs font-bold uppercase tracking-widest hover:bg-accent-electric/15 transition-colors"
    >
      <Bell className="w-3 h-3" />
      {count} new opportunit{count === 1 ? "y" : "ies"} — click to refresh
    </button>
  );
}

/* ─── Expandable row ─────────────────────────────────────────────────────────── */
function ExpandableRow({
  rec,
  isTop,
  onLog,
}: {
  rec: Recommendation;
  isTop: boolean;
  onLog: (rec: Recommendation) => void;
}) {
  const router = useRouter();
  const [isExpanded, setIsExpanded] = useState(false);

  const directionClass =
    rec.direction === "bullish" ? "badge-bull" :
    rec.direction === "bearish" ? "badge-bear" : "badge-neutral";

  const delta = rec.score_delta;

  return (
    <>
      {/* Main data row */}
      <tr
        onClick={() => setIsExpanded((prev) => !prev)}
        className={cn(
          "group cursor-pointer transition-colors border-b border-black/[0.04]",
          isTop && "heat-row",
          isExpanded && "bg-neutral-50/50"
        )}
      >
        {/* Score + delta */}
        <td>
          <div className="flex flex-col items-center gap-0.5">
            <ScoreRing score={rec.confidence_score} size="sm" glow={isTop} />
            {delta !== null && delta !== undefined && (
              <span
                className={cn(
                  "text-2xs font-mono font-bold leading-none",
                  delta > 0 ? "text-bull" : "text-bear"
                )}
              >
                {delta > 0 ? "↑" : "↓"}{Math.abs(delta).toFixed(1)}
              </span>
            )}
          </div>
        </td>

        {/* Symbol */}
        <td>
          <span className="font-bold font-mono text-sm tracking-tight text-foreground">
            {rec.symbol}
          </span>
        </td>

        {/* Direction */}
        <td>
          <span className={cn("badge", directionClass)}>{rec.direction}</span>
        </td>

        {/* Strategy */}
        <td className="text-muted-foreground font-mono">
          {formatStrategy(rec.strategy_type)}
        </td>

        {/* Factor score cells */}
        <td><ScoreCell score={rec.iv_score} /></td>
        <td><ScoreCell score={rec.technical_score} /></td>
        <td><ScoreCell score={rec.liquidity_score} /></td>
        <td><ScoreCell score={rec.event_risk_score} /></td>

        {/* Size */}
        <td>
          <span className="data-cell font-bold">{rec.size_pct.toFixed(1)}%</span>
        </td>

        {/* Max loss */}
        <td>
          <span className="data-cell text-bear/80">
            {rec.max_loss_usd ? `-${formatPrice(rec.max_loss_usd)}` : "—"}
          </span>
        </td>

        {/* Age */}
        <td>
          <span className="data-cell text-muted-foreground">{timeAgo(rec.created_at)}</span>
        </td>

        {/* Actions cell */}
        <td>
          <div className="flex items-center gap-1">
            {/* Dismiss / log — hidden until hover */}
            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
              <button
                onClick={(e) => { e.stopPropagation(); onLog(rec); }}
                title="Quick log to journal"
                className="w-6 h-6 border border-border flex items-center justify-center hover:border-accent-electric hover:text-accent-electric text-muted-foreground transition-colors"
              >
                <BookOpen className="w-3 h-3" />
              </button>
            </div>
            {/* Expand chevron */}
            <div className="w-5 h-5 flex items-center justify-center text-muted-foreground">
              {isExpanded
                ? <ChevronUp className="w-3 h-3" />
                : <ChevronDown className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
              }
            </div>
          </div>
        </td>
      </tr>

      {/* Expanded detail row */}
      {isExpanded && (
        <tr>
          <td colSpan={99} className="p-0 border-b border-black/[0.04]">
            <div className="bg-neutral-50/50 px-6 py-5 animate-row-expand">
              <div className="flex gap-8 flex-wrap">
                {/* Left: factor constellation */}
                <div className="shrink-0">
                  <FactorConstellation
                    factors={{
                      iv_score: rec.iv_score,
                      hv_iv_score: rec.hv_iv_score,
                      technical_score: rec.technical_score,
                      liquidity_score: rec.liquidity_score,
                      event_risk_score: rec.event_risk_score,
                      portfolio_conflict_score: rec.portfolio_conflict_score,
                    }}
                    size={100}
                  />
                </div>

                {/* Center: factor bars */}
                <div className="flex-1 min-w-[200px] space-y-2">
                  <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground/50 mb-2">
                    Factor Scores
                  </div>
                  {Object.entries(FACTOR_LABELS).map(([key, label]) => {
                    const score = ((rec as unknown) as Record<string, number>)[key] ?? 0;
                    const fillClass =
                      score >= 65
                        ? "factor-bar-fill-high"
                        : score >= 40
                        ? "factor-bar-fill-medium"
                        : "factor-bar-fill-low";
                    return (
                      <div key={key} className="flex items-center gap-2">
                        <span className="text-2xs font-mono text-muted-foreground w-24 shrink-0">
                          {label}
                        </span>
                        <div className="flex-1 factor-bar-track">
                          <div
                            className={cn("h-full transition-all duration-500", fillClass)}
                            style={{ width: `${score}%` }}
                          />
                        </div>
                        <span
                          className="text-2xs font-mono w-8 text-right tabular-nums"
                          style={{
                            color:
                              score >= 65
                                ? "hsl(142 71% 45%)"
                                : score >= 40
                                ? "hsl(45 93% 47%)"
                                : "hsl(0 84% 60%)",
                          }}
                        >
                          {score.toFixed(0)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Right: explanation + quick actions */}
                <div className="flex-1 min-w-[180px] flex flex-col justify-between gap-4">
                  {rec.explanation_json?.summary && (
                    <div className="bg-white rounded-xl p-3 border border-black/[0.04] shadow-sm">
                      <p className="text-[11px] font-medium text-neutral-600 leading-relaxed line-clamp-3">
                        {rec.explanation_json.summary}
                      </p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(`/trade/${rec.id}`);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 bg-[#0071E3] text-white text-[11px] font-semibold rounded-full shadow-sm hover:shadow-md hover:bg-[#0071E3]/90 hover:-translate-y-0.5 transition-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Full Detail
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onLog(rec);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 bg-white border border-black/[0.08] text-neutral-600 text-[11px] font-semibold rounded-full shadow-sm hover:border-[#0071E3] hover:text-[#0071E3] hover:shadow-md hover:-translate-y-0.5 transition-all"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Log Trade
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

/* ─── Score cell helper ──────────────────────────────────────────────────────── */
function ScoreCell({ score }: { score: number }) {
  return (
    <span className={cn("data-cell font-bold", scoreToColor(score))}>
      {Math.round(score)}
    </span>
  );
}

/* ─── Main component ─────────────────────────────────────────────────────────── */
export function OpportunityTable() {
  const router = useRouter();
  const qc = useQueryClient();
  const { minConfidence, direction, symbol, setMinConfidence, setDirection, setSymbol } =
    useFeedFilters();
  const [page, setPage] = useState(1);
  const [generateSymbol, setGenerateSymbol] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [newCount, setNewCount] = useState(0);
  const [logTarget, setLogTarget] = useState<Recommendation | null>(null);
  const { symbols: watchlistSymbols } = useWatchlistStore();
  const prevTotalRef = useRef<number | null>(null);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["recommendations", "feed", { minConfidence, direction, symbol, page }],
    queryFn: async () => {
      const result = await recommendationsApi.getFeed({
        page,
        page_size: 20,
        min_confidence: minConfidence > 0 ? minConfidence : undefined,
        direction: direction !== "all" ? direction : undefined,
        symbol: symbol || undefined,
      });
      if (prevTotalRef.current !== null && result.total > prevTotalRef.current) {
        setNewCount(result.total - prevTotalRef.current);
      }
      prevTotalRef.current = result.total;
      return result;
    },
    refetchInterval: 30_000,
  });

  // Compute the top-3 highest-confidence IDs for heat-row treatment
  const topIds = useMemo(() => {
    if (!data?.items.length) return new Set<string>();
    const sorted = [...data.items].sort((a, b) => b.confidence_score - a.confidence_score);
    return new Set(sorted.slice(0, 3).map((r) => r.id));
  }, [data?.items]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!generateSymbol.trim()) return;
    setIsGenerating(true);
    try {
      const rec = await recommendationsApi.generate(generateSymbol.trim().toUpperCase());
      await refetch();
      router.push(`/trade/${rec.id}`);
    } catch {
      toast.error("Failed to analyze symbol");
    } finally {
      setIsGenerating(false);
      setGenerateSymbol("");
    }
  };

  const handleScanAll = useCallback(async () => {
    if (isScanning || watchlistSymbols.length === 0) return;
    setIsScanning(true);
    let succeeded = 0;
    try {
      await Promise.all(
        watchlistSymbols.map(async (sym) => {
          try {
            await recommendationsApi.generate(sym);
            succeeded++;
          } catch {
            // silently skip failed symbols
          }
        })
      );
      await refetch();
      toast.success(`Scanned ${succeeded}/${watchlistSymbols.length} symbols`);
    } finally {
      setIsScanning(false);
    }
  }, [isScanning, watchlistSymbols, refetch]);

  const handleRefreshBanner = () => {
    setNewCount(0);
    refetch();
  };

  const handleAutoAnalyze = async (sym: string) => {
    try {
      await recommendationsApi.generate(sym);
      await refetch();
      toast.success(`${sym} AI Setup Generated`);
    } catch {
      toast.error(`Failed to analyze ${sym}`);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* ── Watchlist bar ────────────────────────────────────────────────── */}
      <WatchlistBar
        onScanAll={handleScanAll}
        isScanning={isScanning}
        onAutoAnalyze={handleAutoAnalyze}
      />

      {/* ── Filter bar ──────────────────────────────────────────────────── */}
      <div className="panel p-2 mb-6 flex flex-wrap items-center gap-4">
        {/* Analyze input */}
        <form
          onSubmit={handleGenerate}
          className="flex items-center gap-2 pl-2"
        >
          <div className="relative group">
            <input
              value={generateSymbol}
              onChange={(e) => setGenerateSymbol(e.target.value.toUpperCase())}
              placeholder="TICKER"
              maxLength={10}
              className="w-32 h-10 px-4 bg-[hsl(var(--surface-1))] shadow-[var(--shadow-neu-pressed)] rounded-xl text-sm font-bold tracking-widest text-foreground placeholder:text-muted-foreground/30 focus:outline-none transition-all uppercase text-center"
            />
          </div>
          <button
            type="submit"
            disabled={isGenerating || !generateSymbol}
            className="btn-primary h-10 px-6 rounded-xl flex items-center gap-2"
          >
            {isGenerating
              ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              : <Zap className="w-3.5 h-3.5" />}
            <span className="font-bold tracking-tight text-xs">{isGenerating ? "SCORING" : "ANALYZE"}</span>
          </button>
        </form>

        <div className="h-6 w-px bg-[rgba(0,0,0,0.08)] hidden md:block" />

        {/* Direction filter */}
        <div className="flex items-center p-1 bg-[hsl(var(--surface-1))] shadow-[var(--shadow-neu-pressed)] rounded-xl">
          {DIRECTION_OPTS.map((d) => (
            <button
              key={d}
              onClick={() => setDirection(d)}
              className={cn(
                "px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest transition-all rounded-lg",
                direction === d
                  ? "bg-[hsl(var(--surface-0))] text-[hsl(var(--accent))] shadow-[var(--shadow-neu-sm)]"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {d}
            </button>
          ))}
        </div>

        {/* Min confidence */}
        <div className="flex items-center gap-2 px-3 h-10 bg-[hsl(var(--surface-1))] shadow-[var(--shadow-neu-pressed)] rounded-xl">
          <Filter className="w-3.5 h-3.5 text-muted-foreground" />
          <select
            value={minConfidence}
            onChange={(e) => setMinConfidence(Number(e.target.value))}
            className="h-full border-none bg-transparent text-[11px] font-bold text-foreground uppercase tracking-widest focus:ring-0 cursor-pointer"
          >
            {[0, 30, 50, 60, 70, 80].map((v) => (
              <option key={v} value={v}>{v > 0 ? `≥${v}` : "ALL"}</option>
            ))}
          </select>
        </div>

        {/* Symbol filter chip */}
        {symbol && (
          <div className="flex items-center gap-2 px-3 h-10 bg-[hsl(var(--accent)/0.15)] shadow-[var(--shadow-neu-pressed)] rounded-xl border border-[hsl(var(--accent)/0.2)]">
            <span className="text-[11px] font-bold tracking-widest text-[hsl(var(--accent))]">{symbol}</span>
            <button onClick={() => setSymbol("")} className="w-4 h-4 flex items-center justify-center rounded-full hover:bg-[hsl(var(--accent)/0.1)] text-[hsl(var(--accent))]">
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
        )}

        {/* Result count + refresh */}
        <div className="ml-auto flex items-center gap-4 px-4">
          <span className="text-[10px] font-bold text-muted-foreground tracking-widest uppercase">
            {data?.total ?? 0} RESULTS
          </span>
          <button 
            onClick={() => refetch()} 
            disabled={isFetching}
            className="w-8 h-8 flex items-center justify-center rounded-xl shadow-[var(--shadow-neu-sm)] bg-[hsl(var(--surface-0))] hover:shadow-[var(--shadow-neu-flat)] active:shadow-[var(--shadow-neu-pressed)] transition-all"
          >
            <RefreshCw className={cn("w-3.5 h-3.5 text-muted-foreground", isFetching && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* ── New opportunities banner ─────────────────────────────────────── */}
      {newCount > 0 && (
        <NewOpportunitiesBanner count={newCount} onRefresh={handleRefreshBanner} />
      )}

      {/* ── Table ───────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-auto rounded-3xl bg-[hsl(var(--surface-0)/0.4)] backdrop-blur-md shadow-[var(--shadow-neu-sm)] border border-white/40 p-2 animate-in fade-in zoom-in-95 duration-700">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <RefreshCw className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : !data?.items.length ? (
          <StarterGuide onScanAll={handleScanAll} />
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                {[
                  { label: "Score", t: "AI Confidence (0-100) based on probabilistic expected value." },
                  { label: "Symbol", t: "" },
                  { label: "Direction", t: "Overall bias driven by order flow and technical momentum." },
                  { label: "Strategy", t: "Recommended option contract structure to maximize theta decay and capitalize on IV." },
                  { label: "IV", t: "Implied Volatility Rank. >50 suggests selling premium, <50 suggests buying." },
                  { label: "Tech", t: "Technical scoring weighting EMA crossovers and relative strength." },
                  { label: "Liq", t: "Measures bid/ask spread width. High scores mean cheap slippage." },
                  { label: "Evt Risk", t: "Proximity to earnings or major Fed data releases." },
                  { label: "Size", t: "Kelly Criterion scaled position sizing recommendation." },
                  { label: "Max Loss", t: "" },
                  { label: "Age", t: "" },
                  { label: "", t: "" },
                ].map((h) => (
                  <th key={h.label || "empty-col"}>
                    <TooltipProvider delayDuration={150}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className={cn("flex items-center gap-1", h.t && "cursor-help decoration-dotted underline-offset-4 decoration-black/[0.15] hover:decoration-black/40")}>
                            {h.label}
                            {h.label && (
                              <svg
                                className="w-2 h-2 text-muted-foreground/30"
                                viewBox="0 0 8 10"
                                fill="currentColor"
                              >
                                <path d="M4 0L7 4H1L4 0ZM4 10L1 6H7L4 10Z" />
                              </svg>
                            )}
                          </span>
                        </TooltipTrigger>
                        {h.t && (
                          <TooltipContent className="bg-white/95 backdrop-blur-md border border-neutral-200 text-neutral-800 shadow-lg text-[11px] max-w-[200px]" side="top">
                            {h.t}
                          </TooltipContent>
                        )}
                      </Tooltip>
                    </TooltipProvider>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.items.map((rec) => (
                <ExpandableRow
                  key={rec.id}
                  rec={rec}
                  isTop={topIds.has(rec.id)}
                  onLog={setLogTarget}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Pagination ──────────────────────────────────────────────────── */}
      {data && data.total > 20 && (
        <div className="panel flex items-center justify-between px-6 py-3 mt-4 mb-8">
          <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
            PAGE {page} / {Math.ceil(data.total / 20)}
          </span>
          <div className="flex gap-3">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="h-9 px-5 rounded-xl shadow-[var(--shadow-neu-sm)] bg-[hsl(var(--surface-0))] text-[10px] font-bold text-foreground uppercase tracking-widest hover:shadow-[var(--shadow-neu-flat)] active:shadow-[var(--shadow-neu-pressed)] disabled:opacity-30 disabled:shadow-none transition-all"
            >
              PREV
            </button>
            <button
              onClick={() => setPage((p) => Math.min(Math.ceil(data.total / 20), p + 1))}
              disabled={page >= Math.ceil(data.total / 20)}
              className="h-9 px-5 rounded-xl shadow-[var(--shadow-neu-sm)] bg-[hsl(var(--surface-0))] text-[10px] font-bold text-foreground uppercase tracking-widest hover:shadow-[var(--shadow-neu-flat)] active:shadow-[var(--shadow-neu-pressed)] disabled:opacity-30 disabled:shadow-none transition-all"
            >
              NEXT
            </button>
          </div>
        </div>
      )}

      {/* ── Quick-log modal ──────────────────────────────────────────────── */}
      {logTarget && (
        <QuickLogModal rec={logTarget} onClose={() => setLogTarget(null)} />
      )}
    </div>
  );
}
