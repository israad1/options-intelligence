"use client";
/**
 * Hedge Suggestions panel.
 * Displays rule-based hedge recommendations based on portfolio Greeks.
 */
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";

interface HedgeSuggestion {
  hedge_type: string;
  priority: string;
  title: string;
  rationale: string;
  suggested_instrument: string;
  suggested_strategy: string;
  estimated_cost_pct: string;
  size_guidance: string;
  risk_reduction: string;
}

const priorityConfig = {
  high: { label: "HIGH", class: "text-bear border-bear" },
  medium: { label: "MED", class: "text-neutral border-neutral" },
  low: { label: "LOW", class: "text-muted-foreground border-border" },
};

function HedgeCard({ suggestion }: { suggestion: HedgeSuggestion }) {
  const [expanded, setExpanded] = useState(false);
  const pConfig = priorityConfig[suggestion.priority as keyof typeof priorityConfig] ?? priorityConfig.low;

  return (
    <div className="border border-border">
      <button
        className="w-full flex items-center justify-between p-3 text-left hover:bg-surface/50 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={cn("text-2xs font-bold border px-1.5 py-0.5 shrink-0", pConfig.class)}>
            {pConfig.label}
          </span>
          <span className="text-sm font-bold font-mono">{suggestion.title}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-2xs font-mono text-muted-foreground">
            {suggestion.estimated_cost_pct}
          </span>
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border p-3 space-y-3">
          <p className="text-2xs font-mono text-foreground/80 leading-relaxed">
            {suggestion.rationale}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="panel-inset p-2">
              <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground mb-1">
                Instrument
              </div>
              <div className="text-xs font-mono font-bold">{suggestion.suggested_instrument}</div>
            </div>
            <div className="panel-inset p-2">
              <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground mb-1">
                Sizing
              </div>
              <div className="text-xs font-mono">{suggestion.size_guidance}</div>
            </div>
          </div>
          <div className="flex items-start gap-2 border-t border-border pt-2">
            <ShieldCheck className="w-3.5 h-3.5 text-bull shrink-0 mt-0.5" />
            <p className="text-2xs font-mono text-bull">{suggestion.risk_reduction}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function HedgeSuggestions() {
  const { data: suggestions = [], isLoading } = useQuery<HedgeSuggestion[]>({
    queryKey: ["hedge-suggestions"],
    queryFn: () => apiClient.get("/portfolio/hedge-suggestions").then((r) => r.data),
    staleTime: 5 * 60_000,
  });

  if (isLoading) return null;

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="section-label">Hedge Suggestions</span>
        <ShieldCheck className="w-3.5 h-3.5 text-accent-electric" />
      </div>
      {!suggestions.length ? (
        <div className="p-4 text-center">
          <p className="text-2xs font-mono text-muted-foreground">
            Portfolio Greeks are well-balanced. No hedges suggested.
          </p>
        </div>
      ) : (
        <div className="p-3 space-y-2">
          <p className="text-2xs font-mono text-muted-foreground">
            Based on current portfolio Greeks. These are suggestions, not recommendations.
          </p>
          <div className="space-y-2">
            {suggestions.map((s, i) => (
              <HedgeCard key={i} suggestion={s} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
