"use client";

import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell,
  LineChart, Line, CartesianGrid,
} from "recharts";
import { cn, formatPrice, formatStrategy, pnlColor } from "@/lib/utils";
import type { JournalStats } from "@/lib/types";

const CHART_STYLE = {
  background: "hsl(0 0% 8%)",
  border: "2px solid hsl(0 0% 20%)",
  borderRadius: "2px",
  fontSize: "11px",
  fontFamily: "monospace",
  color: "hsl(0 0% 91%)",
};

/* ─── P&L monthly chart ─────────────────────────────────────────────────────── */
function PnlChart({ data }: { data: { month: string; pnl: number }[] }) {
  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="section-label">Monthly P&L</span>
      </div>
      <div className="p-4 h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 4 }} barCategoryGap="25%">
            <XAxis
              dataKey="month"
              tick={{ fontSize: 8, fill: "hsl(0 0% 50%)", fontFamily: "monospace" }}
              axisLine={{ stroke: "hsl(0 0% 20%)" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 8, fill: "hsl(0 0% 50%)", fontFamily: "monospace" }}
              axisLine={{ stroke: "hsl(0 0% 20%)" }}
              tickLine={false}
              tickFormatter={(v: number) =>
                `$${Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`
              }
            />
            <Tooltip
              contentStyle={CHART_STYLE}
              formatter={(v: number) => [formatPrice(v), "P&L"]}
              cursor={{ fill: "hsl(0 0% 14%)" }}
            />
            <Bar dataKey="pnl" radius={0}>
              {data.map((d, i) => (
                <Cell key={i} fill={d.pnl >= 0 ? "#22c55e" : "#ef4444"} fillOpacity={0.75} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ─── Win rate by strategy chart ─────────────────────────────────────────────── */
function WinRateByStrategy({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data)
    .map(([strategy, win_rate]) => ({ strategy: formatStrategy(strategy), win_rate }))
    .sort((a, b) => b.win_rate - a.win_rate);

  if (!entries.length) {
    return (
      <div className="panel p-8 flex items-center justify-center">
        <p className="text-2xs font-mono text-muted-foreground uppercase tracking-widest">
          No strategy data yet
        </p>
      </div>
    );
  }

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="section-label">Win Rate by Strategy</span>
      </div>
      <div className="divide-y divide-border">
        {entries.map(({ strategy, win_rate }) => (
          <div key={strategy} className="px-4 py-3 flex items-center gap-4">
            <span className="text-2xs font-mono text-muted-foreground w-36 shrink-0 truncate">
              {strategy}
            </span>
            <div className="flex-1 h-2 bg-surface-3 border border-border">
              <div
                className={cn("h-full transition-all", win_rate >= 60 ? "bg-bull" : win_rate >= 40 ? "bg-neutral" : "bg-bear")}
                style={{ width: `${win_rate}%` }}
              />
            </div>
            <span className={cn(
              "text-xs font-bold font-mono tabular-nums w-10 text-right",
              win_rate >= 60 ? "text-bull" : win_rate >= 40 ? "text-neutral" : "text-bear"
            )}>
              {win_rate.toFixed(0)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Key metrics grid ───────────────────────────────────────────────────────── */
function MetricsGrid({ stats }: { stats: JournalStats }) {
  const metrics = [
    { label: "Total Trades", value: stats.total_trades, cls: "" },
    { label: "Win Rate", value: `${stats.win_rate.toFixed(1)}%`, cls: stats.win_rate >= 50 ? "text-bull" : "text-bear" },
    { label: "Avg P&L / Trade", value: formatPrice(stats.avg_pnl_usd), cls: pnlColor(stats.avg_pnl_usd) },
    { label: "Total P&L", value: formatPrice(stats.total_pnl_usd), cls: pnlColor(stats.total_pnl_usd) },
    { label: "Best Trade", value: formatPrice(stats.best_trade_pnl), cls: "text-bull" },
    { label: "Worst Trade", value: formatPrice(stats.worst_trade_pnl), cls: "text-bear" },
    { label: "Avg Hold (Days)", value: stats.avg_hold_days != null ? `${stats.avg_hold_days.toFixed(1)}d` : "—", cls: "" },
    { label: "Top Setup", value: stats.most_common_setup ? formatStrategy(stats.most_common_setup) : "—", cls: "text-accent-electric" },
  ];

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="section-label">Performance Metrics</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4">
        {metrics.map(({ label, value, cls }, i) => (
          <div
            key={label}
            className={cn(
              "p-4 text-center",
              i % 4 !== 3 && "border-r border-border",
              i < 4 && metrics.length > 4 && "border-b border-border"
            )}
          >
            <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground mb-1.5">{label}</div>
            <div className={cn("text-sm font-mono font-bold tabular-nums", cls)}>{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── AI insights panel ──────────────────────────────────────────────────────── */
function AiInsightsPanel({ stats }: { stats: JournalStats }) {
  const insights: string[] = [];

  if (stats.win_rate < 40) {
    insights.push("Win rate is below 40% — review your entry criteria and consider tightening signal filters.");
  }
  if (stats.avg_hold_days != null && stats.avg_hold_days < 3) {
    insights.push("Average hold time is very short. Early exits may be reducing profitability on winning trades.");
  }
  if (stats.worst_trade_pnl != null && stats.avg_pnl_usd != null && stats.worst_trade_pnl < stats.avg_pnl_usd * -5) {
    insights.push("Your worst trade is a large outlier — consider hard max-loss rules per position.");
  }
  if (stats.most_common_setup) {
    const stratWinRate = stats.win_rate_by_strategy[stats.most_common_setup];
    if (stratWinRate != null && stratWinRate < 35) {
      insights.push(`Your most common setup (${formatStrategy(stats.most_common_setup)}) has a ${stratWinRate.toFixed(0)}% win rate — consider reducing frequency or refining entry conditions.`);
    }
  }
  // Check if any strategy has very high win rate
  const bestStrategy = Object.entries(stats.win_rate_by_strategy).sort((a, b) => b[1] - a[1])[0];
  if (bestStrategy && bestStrategy[1] >= 70) {
    insights.push(`${formatStrategy(bestStrategy[0])} is your highest-performing strategy at ${bestStrategy[1].toFixed(0)}% win rate — consider increasing allocation.`);
  }

  if (!insights.length) {
    insights.push("No significant patterns detected yet — keep logging trades to build a reliable sample size (≥20 trades recommended).");
  }

  return (
    <div className="panel overflow-hidden border-accent-electric shadow-accent">
      <div className="panel-header">
        <span className="section-label !border-l-accent-electric">AI Pattern Insights</span>
        <span className="text-2xs font-mono text-muted-foreground">{stats.total_trades} trades analyzed</span>
      </div>
      <div className="divide-y divide-border">
        {insights.map((insight, i) => (
          <div key={i} className="px-4 py-3 flex gap-3">
            <span className="text-accent-electric shrink-0 text-xs font-bold mt-0.5">→</span>
            <p className="text-xs font-mono text-foreground/80 leading-relaxed">{insight}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Main export ─────────────────────────────────────────────────────────────── */
export function JournalStatsView({ stats }: { stats: JournalStats }) {
  return (
    <div className="p-5 space-y-5 max-w-4xl">
      <MetricsGrid stats={stats} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {stats.pnl_by_month.length > 0 && (
          <PnlChart data={stats.pnl_by_month} />
        )}
        <WinRateByStrategy data={stats.win_rate_by_strategy} />
      </div>

      {stats.total_trades >= 3 && (
        <AiInsightsPanel stats={stats} />
      )}
    </div>
  );
}
