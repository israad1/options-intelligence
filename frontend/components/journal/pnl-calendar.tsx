"use client";
/**
 * P&L Calendar Heatmap.
 * GitHub-style calendar showing daily P&L intensity.
 * Green = profit day, Red = loss day, intensity scales with magnitude.
 */
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";

interface CalendarDay {
  date: string;
  pnl: number;
  trade_count: number;
  outcome_summary: string | null;
}

function getDayColor(pnl: number, maxAbsPnl: number): string {
  if (pnl === 0) return "bg-border";
  const intensity = Math.min(1, Math.abs(pnl) / maxAbsPnl);
  if (pnl > 0) {
    if (intensity >= 0.75) return "bg-bull";
    if (intensity >= 0.40) return "bg-bull/60";
    return "bg-bull/25";
  } else {
    if (intensity >= 0.75) return "bg-bear";
    if (intensity >= 0.40) return "bg-bear/60";
    return "bg-bear/25";
  }
}

function buildCalendarGrid(days: CalendarDay[], weeks: number = 52): {
  weeks: Array<Array<{ date: string; pnl: number; trade_count: number; outcome_summary: string | null } | null>>;
  monthLabels: Array<{ label: string; col: number }>;
} {
  // Build a map of date → data
  const map = new Map(days.map((d) => [d.date, d]));

  // Build grid: 52 weeks × 7 days
  const today = new Date();
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - weeks * 7 + 1);
  // Align to Sunday
  startDate.setDate(startDate.getDate() - startDate.getDay());

  const grid: Array<Array<typeof days[0] | null>> = [];
  const monthLabels: Array<{ label: string; col: number }> = [];
  let lastMonth = -1;

  for (let w = 0; w < weeks; w++) {
    const week: Array<typeof days[0] | null> = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + w * 7 + d);
      const dateStr = date.toISOString().split("T")[0];
      const dayData = map.get(dateStr) ?? null;
      if (dayData === null && date <= today) {
        week.push({ date: dateStr, pnl: 0, trade_count: 0, outcome_summary: null });
      } else {
        week.push(dayData);
      }
      // Month labels
      if (d === 0 && date.getMonth() !== lastMonth && date <= today) {
        monthLabels.push({
          label: date.toLocaleString("en-US", { month: "short" }),
          col: w,
        });
        lastMonth = date.getMonth();
      }
    }
    grid.push(week);
  }
  return { weeks: grid, monthLabels };
}

export function PnLCalendar() {
  const { data: calendarData = [], isLoading } = useQuery<CalendarDay[]>({
    queryKey: ["journal", "pnl-calendar"],
    queryFn: () => apiClient.get("/journal/pnl-calendar").then((r) => r.data),
    staleTime: 10 * 60_000,
  });

  const { grid, monthLabels, maxAbsPnl, totalPnl, tradeDays } = useMemo(() => {
    const { weeks: grid, monthLabels } = buildCalendarGrid(calendarData);
    const pnls = calendarData.map((d) => Math.abs(d.pnl));
    const maxAbsPnl = pnls.length ? Math.max(...pnls) : 1;
    const totalPnl = calendarData.reduce((sum, d) => sum + d.pnl, 0);
    const tradeDays = calendarData.filter((d) => d.trade_count > 0).length;
    return { grid, monthLabels, maxAbsPnl, totalPnl, tradeDays };
  }, [calendarData]);

  if (isLoading) {
    return (
      <div className="panel overflow-hidden">
        <div className="panel-header"><span className="section-label">P&L Calendar</span></div>
        <div className="p-4 h-32 animate-pulse bg-surface" />
      </div>
    );
  }

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="section-label">P&L Calendar</span>
        <div className="flex items-center gap-3 text-2xs font-mono text-muted-foreground">
          <span>{tradeDays} active days</span>
          <span className={cn("font-bold", totalPnl >= 0 ? "text-bull" : "text-bear")}>
            {totalPnl >= 0 ? "+" : ""}${totalPnl.toFixed(0)} YTD
          </span>
        </div>
      </div>
      <div className="p-4 overflow-x-auto">
        {/* Month labels */}
        <div className="flex mb-1" style={{ paddingLeft: "20px" }}>
          {monthLabels.slice(-13).map((m) => (
            <div
              key={m.col}
              className="text-2xs font-mono text-muted-foreground"
              style={{ minWidth: "13px", marginLeft: `${m.col === monthLabels[0]?.col ? 0 : 0}px` }}
            >
              {m.label}
            </div>
          ))}
        </div>

        <div className="flex gap-1">
          {/* Day labels */}
          <div className="flex flex-col gap-1 mr-1">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <div key={i} className="text-2xs font-mono text-muted-foreground/40 h-3 w-3 flex items-center justify-center">
                {i % 2 === 1 ? d : ""}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="flex gap-1">
            {grid.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1">
                {week.map((day, di) => {
                  if (!day) {
                    return <div key={di} className="w-3 h-3" />;
                  }
                  const color = day.trade_count > 0
                    ? getDayColor(day.pnl, maxAbsPnl)
                    : "bg-surface border border-border/30";
                  return (
                    <div
                      key={di}
                      className={cn("w-3 h-3 cursor-pointer transition-opacity hover:opacity-80", color)}
                      title={day.trade_count > 0
                        ? `${day.date}: ${day.outcome_summary || ""} | $${day.pnl >= 0 ? "+" : ""}${day.pnl.toFixed(0)}`
                        : day.date}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-end gap-2 mt-3">
          <span className="text-2xs font-mono text-muted-foreground">Less</span>
          {["bg-bear", "bg-bear/60", "bg-bear/25", "bg-border", "bg-bull/25", "bg-bull/60", "bg-bull"].map((c) => (
            <div key={c} className={cn("w-3 h-3", c)} />
          ))}
          <span className="text-2xs font-mono text-muted-foreground">More</span>
        </div>
      </div>
    </div>
  );
}
