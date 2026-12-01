"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, RefreshCw, XCircle, Zap, Copy, Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Topbar } from "@/components/layout/topbar";
import { ScoreRing, FactorConstellation } from "@/components/common/score-ring";
import { ExplanationPanel } from "@/components/trade/explanation-panel";
import { WhatIfPanel } from "@/components/trade/what-if-panel";
import { SimilarTradesPanel } from "@/components/trade/similar-trades-panel";
import { PriceTargetSparkline } from "@/components/trade/price-target-sparkline";
import { LiveOptionsChain } from "@/components/market/LiveOptionsChain";
import { ExecutionPanel } from "@/components/trade/ExecutionPanel";
import {
  cn, formatPrice, formatStrategy, directionBadgeClass,
  formatDateTime,
} from "@/lib/utils";
import { recommendationsApi } from "@/lib/api/recommendations";
import { journalApi } from "@/lib/api/journal";
import { apiClient } from "@/lib/api/client";
import type { MarketSnapshot } from "@/lib/types";

const FACTOR_LABELS: Record<string, string> = {
  iv_score:                 "IV Rank",
  hv_iv_score:              "HV / IV",
  technical_score:          "Technicals",
  liquidity_score:          "Liquidity",
  event_risk_score:         "Event Risk",
  portfolio_conflict_score: "Port. Fit",
};

const FACTOR_DESCRIPTIONS: Record<string, string> = {
  iv_score:                 "Implied volatility rank vs 52w range",
  hv_iv_score:              "Historical vs implied premium",
  technical_score:          "Trend, momentum, support levels",
  liquidity_score:          "Spread, volume, open interest",
  event_risk_score:         "Earnings, Fed, macro events",
  portfolio_conflict_score: "Correlation with existing positions",
};

function FactorBar({ value, label, description }: { value: number; label: string; description: string }) {
  const tier = value >= 72 ? "high" : value >= 50 ? "medium" : "low";
  return (
    <div className="group space-y-1.5">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-2xs font-bold uppercase tracking-widest text-foreground/80">{label}</span>
          <span className="hidden group-hover:block text-2xs font-mono text-muted-foreground/60 mt-0.5 leading-tight">
            {description}
          </span>
        </div>
        <span className={cn(
          "text-xs font-mono font-bold tabular-nums",
          tier === "high" ? "text-bull" : tier === "medium" ? "text-neutral" : "text-bear"
        )}>
          {Math.round(value)}
        </span>
      </div>
      <div className="factor-bar-track">
        <div
          className={cn("factor-bar-fill-" + tier)}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

export default function TradeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router  = useRouter();
  const qc      = useQueryClient();
  const [copied, setCopied] = useState(false);

  const { data: rec, isLoading } = useQuery({
    queryKey: ["recommendation", id],
    queryFn: () => recommendationsApi.getById(id),
    enabled: !!id,
  });

  const { data: snapshot } = useQuery<MarketSnapshot>({
    queryKey: ["snapshot", rec?.symbol],
    queryFn: () =>
      apiClient.get(`/market/snapshot/${rec!.symbol}`).then((r) => r.data),
    enabled: !!rec?.symbol,
    staleTime: 60_000,
  });

  const dismissMutation = useMutation({
    mutationFn: () => recommendationsApi.dismiss(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recommendations"] });
      toast.success("Dismissed");
      router.push("/feed");
    },
  });

  const logJournalMutation = useMutation({
    mutationFn: () =>
      journalApi.create({
        symbol: rec!.symbol,
        strategy_type: rec!.strategy_type,
        recommendation_id: rec!.id,
        thesis: rec?.summary ?? undefined,
      }),
    onSuccess: () => {
      toast.success("Journal entry created");
      router.push("/journal");
    },
  });

  const handleCopy = () => {
    if (!rec) return;
    const text = `${rec.symbol} ${direction.toUpperCase()} · ${formatStrategy(rec.strategy_type)}\nScore: ${Math.round(rec.confidence_score)}/100\nTarget: ${formatPrice(rec.target_price)} · Stop: ${formatPrice(rec.invalidation_price)}\nSize: ${rec.size_pct.toFixed(1)}% · Max Loss: ${formatPrice(rec.max_loss_usd)}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (isLoading || !rec) {
    return (
      <div className="flex items-center justify-center h-full bg-background">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-5 h-5 animate-spin text-accent-electric" />
          <span className="text-2xs font-mono text-muted-foreground uppercase tracking-widest">Loading analysis…</span>
        </div>
      </div>
    );
  }

  const factorScores = [
    { key: "iv_score",                 value: rec.iv_score                },
    { key: "hv_iv_score",              value: rec.hv_iv_score              },
    { key: "technical_score",          value: rec.technical_score          },
    { key: "liquidity_score",          value: rec.liquidity_score          },
    { key: "event_risk_score",         value: rec.event_risk_score         },
    { key: "portfolio_conflict_score", value: rec.portfolio_conflict_score  },
  ];

  const factorsForConstellation = Object.fromEntries(factorScores.map(f => [f.key, f.value]));

  const direction = (rec.direction ?? "neutral") as "bullish" | "bearish" | "neutral";
  const currentPrice = snapshot?.price ?? rec.target_price ?? 100;

  return (
    <div className="flex flex-col h-full overflow-auto bg-background">
      <Topbar
        title={`${rec.symbol} · Decision Intelligence`}
        subtitle={formatDateTime(rec.created_at)}
      />

      <main className="flex-1 p-5 space-y-5 max-w-6xl">

        {/* ── Back nav ─────────────────────────────────────────────────────── */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-1.5 text-2xs font-mono text-muted-foreground hover:text-accent-electric uppercase tracking-widest transition-colors"
        >
          <ArrowLeft className="w-3 h-3" strokeWidth={2.5} />
          Back to Feed
        </button>

        {/* ══════════════════════════════════════════════════════════════════
            HERO PANEL — Score + Header + Actions
        ══════════════════════════════════════════════════════════════════ */}
        <div className="panel p-0 overflow-hidden">
          {/* Ambient top edge — score-color gradient */}
          <div
            className="h-0.5 w-full"
            style={{
              background: rec.confidence_score >= 72
                ? "linear-gradient(90deg, transparent, hsl(142 71% 45% / 0.8), transparent)"
                : rec.confidence_score >= 50
                ? "linear-gradient(90deg, transparent, hsl(45 93% 47% / 0.8), transparent)"
                : "linear-gradient(90deg, transparent, hsl(0 84% 60% / 0.8), transparent)"
            }}
          />

          <div className="p-6 flex items-start gap-8">
            {/* XL Score Ring with glow */}
            <div className="shrink-0 flex flex-col items-center gap-2">
              <ScoreRing
                score={rec.confidence_score}
                size="xl"
                label="Score"
                glow
              />
              <span className="text-2xs font-mono text-muted-foreground/50 uppercase tracking-widest">
                ENGINE {rec.engine_version ?? "1.0"}
              </span>
            </div>

            {/* Main header content */}
            <div className="flex-1 min-w-0 space-y-3">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h1 className="text-4xl font-black font-mono tracking-tighter leading-none">
                      {rec.symbol}
                    </h1>
                    <span className={cn("badge text-xs", directionBadgeClass(direction))}>
                      {direction}
                    </span>
                    <span className="badge badge-muted text-xs">{formatStrategy(rec.strategy_type)}</span>
                    <span className="badge badge-muted text-xs opacity-60">{rec.status.toUpperCase()}</span>
                  </div>

                  {rec.summary && (
                    <p className="text-xs font-mono text-foreground/60 leading-relaxed max-w-2xl">
                      {rec.summary}
                    </p>
                  )}
                </div>
              </div>

              {/* Key levels inline */}
              <div className="grid grid-cols-4 gap-3">
                {[
                  { label: "Target", value: formatPrice(rec.target_price), color: "text-bull" },
                  { label: "Invalidation", value: formatPrice(rec.invalidation_price), color: "text-bear" },
                  { label: "Size", value: `${rec.size_pct.toFixed(1)}%`, color: "text-foreground" },
                  { label: "Max Loss", value: formatPrice(rec.max_loss_usd), color: "text-bear" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="space-y-0.5">
                    <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground/60">{label}</div>
                    <div className={cn("text-sm font-mono font-bold tabular-nums", color)}>{value}</div>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => logJournalMutation.mutate()}
                  disabled={logJournalMutation.isPending}
                  className="btn-primary"
                >
                  {logJournalMutation.isPending
                    ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    : <BookOpen className="w-3.5 h-3.5" />}
                  Log to Journal
                </button>
                <button
                  onClick={() => dismissMutation.mutate()}
                  disabled={dismissMutation.isPending}
                  className="btn-secondary"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Dismiss
                </button>
                <button onClick={handleCopy} className="btn-secondary">
                  {copied
                    ? <Check className="w-3.5 h-3.5 text-bull" />
                    : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied" : "Copy Setup"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            SIGNAL INTELLIGENCE — Constellation + Factor Bars
        ══════════════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr] gap-5">

          {/* Constellation radar */}
          <div className="panel p-5 flex flex-col items-center justify-center gap-3">
            <div className="section-label self-start">Signal Radar</div>
            <FactorConstellation
              factors={factorsForConstellation}
              size={148}
            />
          </div>

          {/* Factor bars */}
          <div className="panel overflow-hidden">
            <div className="panel-header">
              <span className="section-label">Signal Breakdown</span>
              <span className="flex items-center gap-1.5 text-2xs font-mono text-accent-electric">
                <Zap className="w-3 h-3" />
                {factorScores.filter(f => f.value >= 72).length} strong signals
              </span>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {factorScores.map(({ key, value }) => (
                <FactorBar
                  key={key}
                  value={value}
                  label={FACTOR_LABELS[key] ?? key}
                  description={FACTOR_DESCRIPTIONS[key] ?? ""}
                />
              ))}
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            LIVE EXECUTION
        ══════════════════════════════════════════════════════════════════ */}
        <div className="mt-5 max-w-2xl">
          <ExecutionPanel 
            symbol={rec.symbol}
            strategy={rec.strategy_type}
            limitPriceSuggestion={rec.target_price ?? 1.50}
            maxLoss={rec.max_loss_usd ?? 50.0}
            onSuccess={() => {}}
          />
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            PRICE TRAJECTORY
        ══════════════════════════════════════════════════════════════════ */}
        <PriceTargetSparkline
          currentPrice={currentPrice}
          targetPrice={rec.target_price ?? null}
          invalidationPrice={rec.invalidation_price ?? null}
          direction={direction}
          symbol={rec.symbol}
          expectedMovePct={rec.expected_move_pct ?? null}
        />

        {/* ══════════════════════════════════════════════════════════════════
            REAL-TIME OPTIONS CHAIN
        ══════════════════════════════════════════════════════════════════ */}
        <div className="mt-5">
          <LiveOptionsChain symbol={rec.symbol} />
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            DECISION INTELLIGENCE — What-If + Similar Trades
        ══════════════════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-5">
          <WhatIfPanel
            recommendationId={rec.id}
            symbol={rec.symbol}
            baselineConfidence={rec.confidence_score}
          />
          <SimilarTradesPanel
            recommendationId={rec.id}
          />
        </div>

        {/* ══════════════════════════════════════════════════════════════════
            EXPLANATION
        ══════════════════════════════════════════════════════════════════ */}
        <ExplanationPanel
          summary={rec.summary}
          explanation={rec.explanation_json}
          factorScores={rec.factor_scores}
        />

      </main>
    </div>
  );
}
