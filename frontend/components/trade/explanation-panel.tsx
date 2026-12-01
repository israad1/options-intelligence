"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, TrendingDown, TrendingUp, AlertTriangle, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ExplanationJson, FactorScore } from "@/lib/types";
import { FactorBreakdown } from "@/components/common/factor-bar";

interface ExplanationPanelProps {
  summary: string | null;
  explanation: ExplanationJson | null;
  factorScores: FactorScore[];
  className?: string;
}

export function ExplanationPanel({ summary, explanation, factorScores, className }: ExplanationPanelProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={cn("panel overflow-hidden", className)}>
      {/* Header — always visible */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-start gap-4 p-4 text-left hover:bg-surface-2 transition-colors"
      >
        <div className="shrink-0 w-6 h-6 bg-accent-electric/10 border border-accent-electric/30 flex items-center justify-center mt-0.5">
          <Zap className="w-3 h-3 text-accent-electric" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="section-label mb-2">AI Analysis</div>
          {summary && (
            <p className="text-xs text-foreground/75 leading-relaxed line-clamp-2 font-mono">
              {summary}
            </p>
          )}
        </div>
        <span className="shrink-0 mt-1 text-muted-foreground">
          {expanded
            ? <ChevronUp className="w-4 h-4" />
            : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {/* Expanded */}
      {expanded && (
        <div className="border-t-2 border-border animate-slide-up">
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x-2 divide-border">
            {/* Factor scores */}
            <div className="p-4">
              <div className="section-label mb-4">Factor Breakdown</div>
              <FactorBreakdown factors={factorScores} />
            </div>

            {/* Signals */}
            <div className="p-4 space-y-5">
              {explanation?.bullish_factors && explanation.bullish_factors.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2.5">
                    <TrendingUp className="w-3.5 h-3.5 text-bull" strokeWidth={2.5} />
                    <span className="section-label !border-l-bull">Bullish Signals</span>
                  </div>
                  <ul className="space-y-1.5">
                    {explanation.bullish_factors.map((f, i) => (
                      <li key={i} className="flex gap-2 text-2xs font-mono text-foreground/70">
                        <span className="text-bull shrink-0">+</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {explanation?.bearish_factors && explanation.bearish_factors.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2.5">
                    <TrendingDown className="w-3.5 h-3.5 text-bear" strokeWidth={2.5} />
                    <span className="section-label !border-l-bear">Bearish / Risk</span>
                  </div>
                  <ul className="space-y-1.5">
                    {explanation.bearish_factors.map((f, i) => (
                      <li key={i} className="flex gap-2 text-2xs font-mono text-foreground/70">
                        <span className="text-bear shrink-0">−</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {explanation?.risks && explanation.risks.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-neutral" strokeWidth={2.5} />
                    <span className="section-label !border-l-neutral">Key Risks</span>
                  </div>
                  <ul className="space-y-1.5">
                    {explanation.risks.map((r, i) => (
                      <li key={i} className="flex gap-2 text-2xs font-mono text-foreground/70">
                        <span className="text-neutral shrink-0">!</span>
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Rationale strip */}
          {(explanation?.strategy_rationale || explanation?.sizing_rationale) && (
            <div className="border-t-2 border-border grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x-2 divide-border">
              {explanation.strategy_rationale && (
                <div className="p-4">
                  <div className="section-label mb-2">Strategy Rationale</div>
                  <p className="text-2xs font-mono text-foreground/65 leading-relaxed">
                    {explanation.strategy_rationale}
                  </p>
                </div>
              )}
              {explanation.sizing_rationale && (
                <div className="p-4">
                  <div className="section-label mb-2">Sizing Rationale</div>
                  <p className="text-2xs font-mono text-foreground/65 leading-relaxed">
                    {explanation.sizing_rationale}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
