"use client";

import { cn, formatGreek, severityColor } from "@/lib/utils";
import type { PortfolioSummary, RiskFlag } from "@/lib/types";
import { StatCard, StatGrid } from "@/components/common/stat-card";
import { AlertTriangle } from "lucide-react";

interface GreeksSummaryProps {
  summary: PortfolioSummary;
}

export function GreeksSummary({ summary }: GreeksSummaryProps) {
  return (
    <div className="space-y-4">
      {/* Aggregate row */}
      <StatGrid cols={4}>
        <GreekPanel label="Δ Delta"  value={formatGreek(summary.total_delta)} />
        <GreekPanel label="Γ Gamma"  value={formatGreek(summary.total_gamma)} />
        <GreekPanel label="Θ Theta"  value={formatGreek(summary.total_theta)} valueClass="text-bear" />
        <GreekPanel label="V Vega"   value={formatGreek(summary.total_vega)} />
      </StatGrid>

      {/* By symbol table */}
      {summary.greeks_by_symbol.length > 0 && (
        <div className="panel overflow-hidden">
          <div className="panel-header">
            <span className="section-label">Greeks by Symbol</span>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                {["Symbol","Sector","Delta","Gamma","Theta","Vega","Weight"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summary.greeks_by_symbol.map((g) => (
                <tr key={g.symbol}>
                  <td className="font-bold font-mono text-sm">{g.symbol}</td>
                  <td className="text-muted-foreground">{g.sector ?? "—"}</td>
                  <td className="data-cell">{formatGreek(g.delta)}</td>
                  <td className="data-cell">{formatGreek(g.gamma)}</td>
                  <td className="data-cell text-bear/80">{formatGreek(g.theta)}</td>
                  <td className="data-cell">{formatGreek(g.vega)}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1 bg-surface-3 border border-border">
                        <div
                          className="h-full bg-accent-electric/60"
                          style={{ width: `${Math.min(100, g.weight_pct)}%` }}
                        />
                      </div>
                      <span className="data-cell text-muted-foreground">
                        {g.weight_pct.toFixed(1)}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function GreekPanel({ label, value, valueClass }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="panel p-3 text-center">
      <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground mb-2">{label}</div>
      <div className={cn("text-xl font-mono font-bold tabular-nums", valueClass)}>{value}</div>
    </div>
  );
}

export function RiskFlags({ flags }: { flags: RiskFlag[] }) {
  if (!flags.length) {
    return (
      <div className="panel p-4 flex items-center gap-3">
        <div className="w-2 h-2 bg-bull" />
        <span className="text-xs font-mono text-muted-foreground uppercase tracking-wide">
          No risk flags — portfolio metrics within limits
        </span>
      </div>
    );
  }

  const SEVERITY_BORDER: Record<string, string> = {
    critical: "border-l-4 border-red-500",
    high:     "border-l-4 border-bear",
    medium:   "border-l-4 border-neutral",
    low:      "border-l-4 border-blue-500",
  };

  return (
    <div className="space-y-2">
      {flags.map((flag, i) => (
        <div
          key={i}
          className={cn(
            "panel flex items-start gap-3 p-3",
            SEVERITY_BORDER[flag.severity] ?? "border-l-4 border-border"
          )}
        >
          <AlertTriangle
            className={cn("w-3.5 h-3.5 shrink-0 mt-0.5", severityColor(flag.severity))}
            strokeWidth={2.5}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className={cn("text-2xs font-bold uppercase tracking-widest", severityColor(flag.severity))}>
                {flag.severity}
              </span>
              <span className="text-muted-foreground">·</span>
              <span className="text-2xs font-mono text-muted-foreground uppercase">
                {flag.flag_type.replace(/_/g, " ")}
              </span>
              {flag.symbol && (
                <>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-2xs font-bold font-mono">{flag.symbol}</span>
                </>
              )}
            </div>
            <p className="text-xs font-mono text-foreground/80">{flag.message}</p>
            {flag.suggested_action && (
              <p className="text-2xs font-mono text-muted-foreground mt-1">
                → {flag.suggested_action}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
