"use client";
/**
 * Correlation Warnings panel.
 * Shows when portfolio positions are correlated by sector, delta direction, or vega.
 */
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Shield } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";

interface CorrelationWarning {
  warning_type: string;
  severity: string;
  symbols: string[];
  message: string;
  detail: string;
  metric_value: number;
  suggested_action: string;
}

const severityConfig = {
  critical: { color: "text-bear border-bear", bg: "bg-bear/5", icon: "🔴" },
  high: { color: "text-bear border-bear", bg: "bg-bear/5", icon: "🔴" },
  medium: { color: "text-neutral border-neutral", bg: "bg-neutral/5", icon: "🟡" },
  low: { color: "text-muted-foreground border-border", bg: "", icon: "⚪" },
};

export function CorrelationWarnings({ newSymbol, newSector, newDelta }: {
  newSymbol?: string;
  newSector?: string;
  newDelta?: number;
}) {
  const { data: warnings = [], isLoading } = useQuery<CorrelationWarning[]>({
    queryKey: ["correlation-warnings", newSymbol, newSector, newDelta],
    queryFn: () =>
      apiClient.get("/portfolio/correlation-warnings", {
        params: {
          ...(newSymbol && { new_symbol: newSymbol }),
          ...(newSector && { new_sector: newSector }),
          ...(newDelta !== undefined && { new_delta: newDelta }),
        },
      }).then((r) => r.data),
    staleTime: 2 * 60_000,
  });

  if (isLoading) return null;
  if (!warnings.length) {
    return (
      <div className="flex items-center gap-2 px-3 py-2 border border-border text-2xs font-mono text-bull">
        <Shield className="w-3.5 h-3.5" />
        <span>No correlation risks detected in current portfolio</span>
      </div>
    );
  }

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="section-label">Correlation Warnings</span>
        <span className="badge badge-bear">{warnings.length}</span>
      </div>
      <div className="divide-y divide-border">
        {warnings.map((w, i) => {
          const config = severityConfig[w.severity as keyof typeof severityConfig] ?? severityConfig.low;
          return (
            <div key={i} className={cn("p-4 space-y-2", config.bg)}>
              <div className="flex items-start gap-2">
                <span className="text-sm">{config.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className={cn("text-xs font-bold font-mono", config.color)}>
                    {w.message}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {w.symbols.map((sym) => (
                      <span key={sym} className="text-2xs font-mono font-bold border border-border px-1">
                        {sym}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-2xs font-mono text-muted-foreground pl-5">{w.detail}</p>
              <div className="pl-5 flex items-start gap-1.5">
                <AlertTriangle className="w-3 h-3 text-neutral shrink-0 mt-0.5" />
                <p className="text-2xs font-mono text-foreground/70">{w.suggested_action}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
