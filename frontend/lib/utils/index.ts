import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNow } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ── Number formatting ─────────────────────────────────────────────────────────

export function formatPrice(value: number | null | undefined): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPct(value: number | null | undefined, decimals = 1): string {
  if (value == null) return "—";
  return `${value >= 0 ? "+" : ""}${value.toFixed(decimals)}%`;
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCompact(value: number | null | undefined): string {
  if (value == null) return "—";
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatGreek(value: number | null | undefined): string {
  if (value == null) return "—";
  return value.toFixed(4);
}

// ── Score utilities ───────────────────────────────────────────────────────────

export function scoreToColor(score: number): string {
  if (score >= 65) return "text-bull";
  if (score >= 40) return "text-neutral";
  return "text-bear";
}

export function scoreToSeverity(score: number): "high" | "medium" | "low" {
  if (score >= 65) return "high";
  if (score >= 40) return "medium";
  return "low";
}

export function scoreToBadgeClass(score: number): string {
  if (score >= 65) return "badge-bull";
  if (score >= 40) return "badge-neutral";
  return "badge-bear";
}

export function pnlColor(value: number | null | undefined): string {
  if (value == null) return "text-muted-foreground";
  if (value > 0) return "text-bull";
  if (value < 0) return "text-bear";
  return "text-muted-foreground";
}

// ── Direction utilities ───────────────────────────────────────────────────────

/** Returns the CSS class name for a direction badge (works with .badge-* utility classes). */
export function directionBadgeClass(direction: string): string {
  switch (direction) {
    case "bullish": return "badge-bull";
    case "bearish": return "badge-bear";
    default:        return "badge-neutral";
  }
}

export function directionIcon(direction: string): string {
  switch (direction) {
    case "bullish": return "↑";
    case "bearish": return "↓";
    default: return "→";
  }
}

// ── Strategy labels ───────────────────────────────────────────────────────────

export const STRATEGY_LABELS: Record<string, string> = {
  bull_put_spread: "Bull Put Spread",
  bear_call_spread: "Bear Call Spread",
  iron_condor: "Iron Condor",
  bull_call_spread: "Bull Call Spread",
  bear_put_spread: "Bear Put Spread",
  long_straddle: "Long Straddle",
  short_strangle: "Short Strangle",
  covered_call: "Covered Call",
  cash_secured_put: "Cash-Secured Put",
  long_call: "Long Call",
  long_put: "Long Put",
};

export function formatStrategy(key: string): string {
  return STRATEGY_LABELS[key] ?? key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// ── Date utilities ────────────────────────────────────────────────────────────

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  return format(new Date(iso), "MMM d, yyyy");
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return format(new Date(iso), "MMM d HH:mm");
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "—";
  return formatDistanceToNow(new Date(iso), { addSuffix: true });
}

// ── Severity colors ───────────────────────────────────────────────────────────

export function severityColor(severity: string): string {
  switch (severity) {
    case "critical": return "text-red-400";
    case "high": return "text-bear";
    case "medium": return "text-neutral";
    case "low": return "text-blue-400";
    default: return "text-muted-foreground";
  }
}

export function severityBg(severity: string): string {
  switch (severity) {
    case "critical": return "border-l-4 border-l-red-500";
    case "high":     return "border-l-4 border-l-bear";
    case "medium":   return "border-l-4 border-l-neutral";
    case "low":      return "border-l-4 border-l-blue-500";
    default:         return "";
  }
}
