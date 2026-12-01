import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface StatCardProps {
  label: string;
  value: string | number | ReactNode;
  sub?: string;
  trend?: "up" | "down" | "flat";
  accent?: boolean;
  className?: string;
  valueClassName?: string;
}

export function StatCard({
  label, value, sub, trend, accent, className, valueClassName,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "panel flex flex-col gap-1.5 p-4",
        accent && "border-accent-electric shadow-accent",
        className
      )}
    >
      <span className="section-label">{label}</span>
      <div
        className={cn(
          "text-2xl font-bold font-mono tabular-nums leading-none mt-1",
          trend === "up"   && "pnl-positive",
          trend === "down" && "pnl-negative",
          valueClassName
        )}
      >
        {value}
      </div>
      {sub && (
        <span className="text-2xs text-muted-foreground font-mono mt-0.5">{sub}</span>
      )}
    </div>
  );
}

interface StatGridProps {
  children: ReactNode;
  cols?: 2 | 3 | 4 | 5 | 6;
  className?: string;
}

export function StatGrid({ children, cols = 4, className }: StatGridProps) {
  return (
    <div
      className={cn(
        "grid gap-3",
        cols === 2 && "grid-cols-2",
        cols === 3 && "grid-cols-3",
        cols === 4 && "grid-cols-2 sm:grid-cols-4",
        cols === 5 && "grid-cols-2 sm:grid-cols-5",
        cols === 6 && "grid-cols-3 sm:grid-cols-6",
        className
      )}
    >
      {children}
    </div>
  );
}
