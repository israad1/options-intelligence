"use client";
/**
 * Similar Past Trades panel.
 * Shows journal entries that are similar to the current recommendation.
 * Helps trader recall how analogous setups performed.
 */
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { BookOpen, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";

interface SimilarTrade {
  entry_id: string;
  symbol: string;
  strategy_type: string | null;
  outcome: string | null;
  pnl_usd: number | null;
  pnl_pct: number | null;
  similarity_score: number;
  similarity_reasons: string[];
  entry_date: string;
  hold_duration_days: number | null;
  thesis: string | null;
}

function OutcomeIcon({ outcome }: { outcome: string | null }) {
  if (outcome === "win") return <TrendingUp className="w-3.5 h-3.5 text-bull" />;
  if (outcome === "loss") return <TrendingDown className="w-3.5 h-3.5 text-bear" />;
  return <Minus className="w-3.5 h-3.5 text-muted-foreground" />;
}

function SimilarityBar({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-16 h-1 bg-border relative overflow-hidden">
        <div
          className="absolute inset-y-0 left-0 bg-accent-electric"
          style={{ width: `${score * 100}%` }}
        />
      </div>
      <span className="text-2xs font-mono text-muted-foreground">{(score * 100).toFixed(0)}%</span>
    </div>
  );
}

export function SimilarTradesPanel({ recommendationId }: { recommendationId: string }) {
  const { data: trades, isLoading } = useQuery<SimilarTrade[]>({
    queryKey: ["similar-trades", recommendationId],
    queryFn: () =>
      apiClient.get(`/recommendations/${recommendationId}/similar-trades`).then((r) => r.data),
    staleTime: 5 * 60_000,
  });

  if (isLoading) {
    return (
      <div className="panel overflow-hidden">
        <div className="panel-header"><span className="section-label">Similar Past Trades</span></div>
        <div className="p-4 space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 bg-surface animate-pulse border border-border" />
          ))}
        </div>
      </div>
    );
  }

  if (!trades?.length) {
    return (
      <div className="panel overflow-hidden">
        <div className="panel-header"><span className="section-label">Similar Past Trades</span></div>
        <div className="p-6 text-center">
          <BookOpen className="w-6 h-6 text-border mx-auto mb-2" />
          <p className="text-2xs font-mono text-muted-foreground uppercase tracking-widest">
            No similar trades in your journal yet
          </p>
          <p className="text-2xs font-mono text-muted-foreground/50 mt-1">
            Log more trades to see pattern matches here
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="section-label">Similar Past Trades</span>
        <Link href="/journal" className="text-2xs font-mono text-muted-foreground hover:text-accent-electric transition-colors uppercase tracking-wide">
          Journal →
        </Link>
      </div>
      <div className="divide-y divide-border">
        {trades.map((trade) => (
          <Link
            key={trade.entry_id}
            href={`/journal?entry=${trade.entry_id}`}
            className="block px-4 py-3 hover:bg-surface/50 transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <OutcomeIcon outcome={trade.outcome} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold font-mono">{trade.symbol}</span>
                    {trade.strategy_type && (
                      <span className="text-2xs font-mono text-muted-foreground">
                        {trade.strategy_type.replace(/_/g, " ")}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <SimilarityBar score={trade.similarity_score} />
                    <span className="text-2xs font-mono text-muted-foreground">
                      {trade.similarity_reasons[0]}
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                {trade.pnl_usd !== null && (
                  <div className={cn(
                    "text-sm font-mono font-bold",
                    trade.pnl_usd > 0 ? "text-bull" : trade.pnl_usd < 0 ? "text-bear" : "text-muted-foreground"
                  )}>
                    {trade.pnl_usd > 0 ? "+" : ""}{formatPrice(trade.pnl_usd)}
                  </div>
                )}
                {trade.hold_duration_days && (
                  <div className="text-2xs font-mono text-muted-foreground">
                    {trade.hold_duration_days}d hold
                  </div>
                )}
              </div>
            </div>
            {trade.thesis && (
              <p className="text-2xs font-mono text-muted-foreground/60 mt-1.5 line-clamp-1">
                {trade.thesis}
              </p>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
