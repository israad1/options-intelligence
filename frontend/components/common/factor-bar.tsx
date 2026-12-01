"use client";

import { cn } from "@/lib/utils";
import type { FactorScore } from "@/lib/types";

interface FactorBarProps {
  factor: FactorScore;
}

export function FactorBar({ factor }: FactorBarProps) {
  const score = factor.normalized_score ?? 0;
  const trackColor =
    score >= 65 ? "bg-bull" :
    score >= 40 ? "bg-neutral" :
    "bg-bear";

  return (
    <div className="flex items-center gap-3">
      <span className="w-28 text-2xs font-mono text-muted-foreground uppercase tracking-wide truncate shrink-0">
        {factor.label ?? factor.factor_name}
      </span>
      <div className="flex-1 h-1 bg-surface-3 border border-border">
        <div
          className={cn("h-full transition-all duration-500", trackColor)}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className={cn(
        "w-7 text-right text-2xs font-bold font-mono tabular-nums shrink-0",
        score >= 65 ? "text-bull" : score >= 40 ? "text-neutral" : "text-bear"
      )}>
        {Math.round(score)}
      </span>
    </div>
  );
}

export function FactorBreakdown({
  factors,
  className,
}: {
  factors: FactorScore[];
  className?: string;
}) {
  return (
    <div className={cn("space-y-2.5", className)}>
      {factors.map((f) => <FactorBar key={f.factor_name} factor={f} />)}
    </div>
  );
}
