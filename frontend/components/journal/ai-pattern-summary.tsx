"use client";
/**
 * AI Pattern Summary panel.
 * Displays LLM-detected behavioral and performance patterns from journal history.
 * Cached 24h server-side. User can trigger refresh.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Brain, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";

interface PatternsJson {
  strengths: string[];
  weaknesses: string[];
  best_setup: string;
  worst_setup: string;
  emotion_impact: string;
  suggested_adjustments: string[];
  insight: string;
}

interface PatternSummaryResponse {
  entries_analyzed: number;
  pattern_text: string | null;
  patterns_json: PatternsJson | Record<string, unknown>;
  generated_at: string;
  status: string;
}

export function AIPatternSummary() {
  const qc = useQueryClient();
  const [expanded, setExpanded] = useState(false);

  const { data: summary, isLoading } = useQuery<PatternSummaryResponse>({
    queryKey: ["journal", "ai-pattern-summary"],
    queryFn: () => apiClient.get("/journal/ai-pattern-summary").then((r) => r.data),
    refetchInterval: (query) =>
      (query.state.data as PatternSummaryResponse | undefined)?.status === "generating" ? 5000 : false,
    staleTime: 60_000,
  });

  const generateMutation = useMutation({
    mutationFn: () => apiClient.post("/journal/ai-pattern-summary/generate").then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["journal", "ai-pattern-summary"] });
      toast.success("Pattern analysis started — results in 10-30 seconds");
    },
    onError: () => toast.error("Could not start pattern analysis"),
  });

  if (isLoading) {
    return (
      <div className="panel overflow-hidden">
        <div className="panel-header"><span className="section-label">AI Pattern Analysis</span></div>
        <div className="p-4 animate-pulse h-20 bg-surface" />
      </div>
    );
  }

  const patterns = summary?.patterns_json as PatternsJson | null;
  const isGenerating = summary?.status === "generating" || generateMutation.isPending;
  const hasData = summary?.status === "ready" && patterns && Object.keys(patterns).length > 0;

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <div className="flex items-center gap-2">
          <Brain className="w-3.5 h-3.5 text-accent-electric" />
          <span className="section-label">AI Pattern Analysis</span>
          {summary?.entries_analyzed ? (
            <span className="text-2xs font-mono text-muted-foreground">
              ({summary.entries_analyzed} trades)
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {summary?.generated_at && (
            <span className="text-2xs font-mono text-muted-foreground/50">
              {new Date(summary.generated_at).toLocaleDateString()}
            </span>
          )}
          <button
            onClick={() => generateMutation.mutate()}
            disabled={isGenerating}
            className="flex items-center gap-1 text-2xs font-mono text-muted-foreground hover:text-accent-electric transition-colors uppercase tracking-wide disabled:opacity-40"
          >
            <RefreshCw className={cn("w-3 h-3", isGenerating && "animate-spin")} />
            {isGenerating ? "Analyzing..." : "Refresh"}
          </button>
        </div>
      </div>

      {!hasData && !isGenerating && (
        <div className="p-6 text-center space-y-3">
          <Brain className="w-8 h-8 text-border mx-auto" />
          <div>
            <p className="text-xs font-mono text-muted-foreground">No pattern analysis yet</p>
            <p className="text-2xs font-mono text-muted-foreground/50 mt-1">
              Requires at least 3 closed trades with outcomes logged
            </p>
          </div>
          <button
            onClick={() => generateMutation.mutate()}
            disabled={isGenerating}
            className="px-4 py-1.5 border border-accent-electric text-accent-electric text-2xs font-mono font-bold hover:bg-accent-electric/5 transition-colors disabled:opacity-40"
          >
            {isGenerating ? "Analyzing..." : "Generate Analysis"}
          </button>
        </div>
      )}

      {isGenerating && !hasData && (
        <div className="p-4 flex items-center gap-3">
          <RefreshCw className="w-4 h-4 text-accent-electric animate-spin shrink-0" />
          <div>
            <p className="text-xs font-mono">Analyzing your trading patterns...</p>
            <p className="text-2xs font-mono text-muted-foreground">Usually takes 10-30 seconds</p>
          </div>
        </div>
      )}

      {hasData && patterns && (
        <div className="p-4 space-y-4">
          {/* Key insight */}
          {patterns.insight && (
            <div className="panel-inset p-3">
              <p className="text-xs font-mono leading-relaxed">{patterns.insight}</p>
            </div>
          )}

          {/* Strengths & Weaknesses */}
          <div className="grid grid-cols-2 gap-3">
            {patterns.strengths?.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-2xs font-bold uppercase tracking-widest text-bull">
                  Strengths
                </div>
                {patterns.strengths.slice(0, 3).map((s, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <span className="text-bull text-xs shrink-0 mt-0.5">✓</span>
                    <p className="text-2xs font-mono text-foreground/80">{s}</p>
                  </div>
                ))}
              </div>
            )}
            {patterns.weaknesses?.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-2xs font-bold uppercase tracking-widest text-bear">
                  Weaknesses
                </div>
                {patterns.weaknesses.slice(0, 3).map((w, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <span className="text-bear text-xs shrink-0 mt-0.5">✗</span>
                    <p className="text-2xs font-mono text-foreground/80">{w}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Suggested adjustments */}
          {patterns.suggested_adjustments?.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-2xs font-bold uppercase tracking-widest text-accent-electric">
                Suggested Adjustments
              </div>
              {patterns.suggested_adjustments.map((adj, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <span className="text-accent-electric text-xs shrink-0">→</span>
                  <p className="text-2xs font-mono">{adj}</p>
                </div>
              ))}
            </div>
          )}

          {/* Expandable details */}
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 text-2xs font-mono text-muted-foreground hover:text-accent-electric transition-colors"
          >
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {expanded ? "Show less" : "Best & worst setups, emotion impact"}
          </button>

          {expanded && (
            <div className="space-y-3 border-t border-border pt-3">
              {patterns.best_setup && (
                <div>
                  <div className="text-2xs font-bold uppercase tracking-widest text-bull mb-1">Best Setup</div>
                  <p className="text-2xs font-mono">{patterns.best_setup}</p>
                </div>
              )}
              {patterns.worst_setup && (
                <div>
                  <div className="text-2xs font-bold uppercase tracking-widest text-bear mb-1">Worst Setup</div>
                  <p className="text-2xs font-mono">{patterns.worst_setup}</p>
                </div>
              )}
              {patterns.emotion_impact && (
                <div>
                  <div className="text-2xs font-bold uppercase tracking-widest text-neutral mb-1">Emotion Impact</div>
                  <p className="text-2xs font-mono">{patterns.emotion_impact}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
