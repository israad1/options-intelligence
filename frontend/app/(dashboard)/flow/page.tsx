"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useRef, useCallback } from "react";
import { Topbar } from "@/components/layout/topbar";
import { terminalApi, type FlowAnomaly } from "@/lib/api/terminal";
import { cn } from "@/lib/utils";
import {
  Flame,
  TrendingUp,
  TrendingDown,
  Activity,
  RefreshCw,
  Copy,
  Check,
  X,
  ChevronDown,
  Search,
  SlidersHorizontal,
  Zap,
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import { Treemap, ResponsiveContainer, Tooltip } from "recharts";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDollar(n: number, compact = false) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(compact ? 1 : 2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n}`;
}

function formatDollarBig(n: number) {
  if (n >= 1_000_000) return { value: (n / 1_000_000).toFixed(2), suffix: "M" };
  if (n >= 1_000) return { value: (n / 1_000).toFixed(0), suffix: "K" };
  return { value: String(n), suffix: "" };
}

// ─── Animated Counter ─────────────────────────────────────────────────────────

function AnimatedNumber({ value, prefix = "", suffix = "", decimals = 0 }: {
  value: number; prefix?: string; suffix?: string; decimals?: number;
}) {
  const [displayed, setDisplayed] = useState(0);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const startValRef = useRef<number>(0);

  useEffect(() => {
    const duration = 900;
    startRef.current = performance.now();
    startValRef.current = displayed;
    const animate = (now: number) => {
      const elapsed = now - startRef.current;
      const progress = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      setDisplayed(startValRef.current + (value - startValRef.current) * ease);
      if (progress < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span>
      {prefix}{decimals === 0 ? Math.round(displayed).toLocaleString() : displayed.toFixed(decimals)}{suffix}
    </span>
  );
}

// ─── Treemap Heat Map ─────────────────────────────────────────────────────────

function HeatMapCell(props: {
  x?: number; y?: number; width?: number; height?: number;
  ticker?: string; isCall?: boolean; dollar_value?: number; is_hot?: boolean;
}) {
  const { x = 0, y = 0, width = 0, height = 0, ticker = "", isCall = true, is_hot = false } = props;
  if (width < 20 || height < 20) return null;
  return (
    <g>
      <rect
        x={x + 1} y={y + 1} width={width - 2} height={height - 2}
        rx={6}
        fill={isCall ? "rgba(33,139,77,0.13)" : "rgba(214,58,42,0.13)"}
        stroke={isCall ? "rgba(33,139,77,0.35)" : "rgba(214,58,42,0.35)"}
        strokeWidth={is_hot ? 2 : 1}
      />
      {is_hot && (
        <rect
          x={x + 1} y={y + 1} width={width - 2} height={2}
          rx={2}
          fill={isCall ? "rgba(33,139,77,0.7)" : "rgba(214,58,42,0.7)"}
        />
      )}
      {width > 40 && height > 30 && (
        <text
          x={x + width / 2} y={y + height / 2 - (height > 50 ? 8 : 0)}
          textAnchor="middle" dominantBaseline="middle"
          fontSize={Math.min(14, Math.max(9, width / 5))}
          fontWeight="800"
          fill={isCall ? "hsl(140 60% 26%)" : "hsl(5 80% 40%)"}
        >
          {ticker}
        </text>
      )}
      {width > 40 && height > 50 && (
        <text
          x={x + width / 2} y={y + height / 2 + 10}
          textAnchor="middle" dominantBaseline="middle"
          fontSize={Math.min(11, Math.max(8, width / 7))}
          fontWeight="600"
          fill={isCall ? "rgba(33,139,77,0.8)" : "rgba(214,58,42,0.8)"}
        >
          {formatDollar(props.dollar_value ?? 0, true)}
        </text>
      )}
    </g>
  );
}

interface TreeNode {
  name: string;
  size: number;
  isCall: boolean;
  is_hot: boolean;
  dollar_value: number;
}

function FlowHeatMap({ flow }: { flow: FlowAnomaly[] }) {
  // Aggregate per ticker
  const map = new Map<string, { dollar: number; calls: number; puts: number; is_hot: boolean }>();
  for (const f of flow) {
    const cur = map.get(f.ticker) ?? { dollar: 0, calls: 0, puts: 0, is_hot: false };
    cur.dollar += f.dollar_value;
    if (f.option_type === "call") cur.calls += f.dollar_value;
    else cur.puts += f.dollar_value;
    if (f.is_hot) cur.is_hot = true;
    map.set(f.ticker, cur);
  }

  const data: TreeNode[] = Array.from(map.entries()).map(([ticker, v]) => ({
    name: ticker,
    size: v.dollar,
    isCall: v.calls >= v.puts,
    is_hot: v.is_hot,
    dollar_value: v.dollar,
  }));

  const CustomContent = (props: Record<string, unknown>) => {
    const node = props as {
      x?: number; y?: number; width?: number; height?: number;
      name?: string; isCall?: boolean; is_hot?: boolean; dollar_value?: number;
    };
    return (
      <HeatMapCell
        x={node.x} y={node.y} width={node.width} height={node.height}
        ticker={node.name} isCall={node.isCall} is_hot={node.is_hot}
        dollar_value={node.dollar_value}
      />
    );
  };

  return (
    <ResponsiveContainer width="100%" height={180}>
      <Treemap
        data={data}
        dataKey="size"
        content={<CustomContent />}
        isAnimationActive={false}
      >
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const d = payload[0].payload as TreeNode;
            return (
              <div style={{
                background: "hsl(var(--surface-0))",
                border: "1px solid rgba(0,0,0,0.1)",
                borderRadius: 8,
                padding: "8px 12px",
                fontSize: 12,
                fontWeight: 600,
                boxShadow: "0 4px 16px rgba(0,0,0,0.12)"
              }}>
                <div style={{ fontWeight: 800, fontSize: 14 }}>{d.name}</div>
                <div style={{ color: d.isCall ? "hsl(var(--bull))" : "hsl(var(--bear))" }}>
                  {d.isCall ? "↑ Bullish" : "↓ Bearish"} · {formatDollar(d.dollar_value)}
                </div>
              </div>
            );
          }}
        />
      </Treemap>
    </ResponsiveContainer>
  );
}

// ─── Buy/Sell Pressure Bar ────────────────────────────────────────────────────

function PressureBar({ pressure }: { pressure: number }) {
  const pct = Math.round(pressure * 100);
  const color = pct >= 60 ? "hsl(var(--bull))" : pct <= 40 ? "hsl(var(--bear))" : "hsl(var(--amber))";
  return (
    <div className="flex flex-col gap-1 min-w-[100px]">
      <div className="flex justify-between text-[10px] font-bold tabular-nums" style={{ color }}>
        <span>BUY {pct}%</span>
        <span style={{ color: "hsl(var(--foreground-2))" }}>SELL {100 - pct}%</span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.08)" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

// ─── Copy Alert Button ────────────────────────────────────────────────────────

function CopyAlertBtn({ item }: { item: FlowAnomaly }) {
  const [copied, setCopied] = useState(false);
  const copy = (e: React.MouseEvent) => {
    e.stopPropagation();
    const msg = `🔥 UNUSUAL FLOW ALERT — $${item.ticker} ${item.option_type.toUpperCase()} $${item.strike} exp ${item.expiry} | Vol ${item.volume.toLocaleString()} (${item.relative_ratio.toFixed(1)}x avg) | ${formatDollar(item.dollar_value)} flow | Buy pressure ${Math.round(item.buy_pressure * 100)}%`;
    navigator.clipboard.writeText(msg);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={copy}
      title="Copy alert"
      className="p-1.5 rounded-lg transition-colors"
      style={{
        background: copied ? "rgba(33,139,77,0.12)" : "rgba(0,0,0,0.05)",
        color: copied ? "hsl(var(--bull))" : "hsl(var(--foreground-2))",
      }}
    >
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

// ─── Flow Card Row ────────────────────────────────────────────────────────────

function FlowCard({ item, onClick, isSelected }: {
  item: FlowAnomaly;
  onClick: () => void;
  isSelected: boolean;
}) {
  const isCall = item.option_type === "call";
  const { value, suffix } = formatDollarBig(item.dollar_value);

  return (
    <div
      onClick={onClick}
      className="relative flex items-center gap-4 px-4 py-3 cursor-pointer transition-all"
      style={{
        borderLeft: item.is_hot
          ? "3px solid hsl(var(--amber))"
          : isCall
          ? "3px solid rgba(33,139,77,0.4)"
          : "3px solid rgba(214,58,42,0.4)",
        background: isSelected
          ? "rgba(0,113,227,0.06)"
          : item.is_hot
          ? "rgba(194,122,14,0.04)"
          : isCall
          ? "rgba(33,139,77,0.03)"
          : "rgba(214,58,42,0.03)",
        borderBottom: "1px solid rgba(0,0,0,0.06)",
        boxShadow: isSelected ? "inset 0 0 0 1px rgba(0,113,227,0.2)" : undefined,
      }}
    >
      {/* Ticker */}
      <div className="w-16 shrink-0">
        <div className="flex items-center gap-1.5">
          {item.is_hot && <Flame className="w-3 h-3 shrink-0" style={{ color: "hsl(var(--amber))" }} />}
          <span className="text-[14px] font-black tracking-tight">{item.ticker}</span>
        </div>
        <span
          className="text-[10px] font-bold px-1.5 py-0.5 rounded-full mt-0.5 inline-block"
          style={{
            background: isCall ? "rgba(33,139,77,0.12)" : "rgba(214,58,42,0.12)",
            color: isCall ? "hsl(var(--bull))" : "hsl(var(--bear))",
          }}
        >
          {item.option_type.toUpperCase()}
        </span>
      </div>

      {/* Contract */}
      <div className="w-32 shrink-0">
        <div className="flex items-center gap-1 text-[12px] font-semibold">
          {isCall ? (
            <TrendingUp className="w-3.5 h-3.5" style={{ color: "hsl(var(--bull))" }} />
          ) : (
            <TrendingDown className="w-3.5 h-3.5" style={{ color: "hsl(var(--bear))" }} />
          )}
          <span>${item.strike} {item.option_type === "call" ? "C" : "P"}</span>
        </div>
        <div className="text-[11px] font-mono mt-0.5" style={{ color: "hsl(var(--foreground-2))" }}>
          exp {item.expiry}
        </div>
      </div>

      {/* Volume / OI */}
      <div className="w-28 shrink-0 hidden sm:block">
        <div className="text-[12px] font-mono tabular-nums font-semibold">
          {item.volume.toLocaleString()}
        </div>
        <div className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>
          OI {item.open_interest.toLocaleString()}
        </div>
      </div>

      {/* Pressure bar */}
      <div className="flex-1 min-w-[100px] hidden md:block">
        <PressureBar pressure={item.buy_pressure} />
      </div>

      {/* Dollar flow */}
      <div className="w-24 shrink-0 text-right">
        <div className="flex items-baseline justify-end gap-0.5">
          <span className="text-[20px] font-black tabular-nums leading-none" style={{ color: "hsl(var(--bull))" }}>
            {value}
          </span>
          <span className="text-[12px] font-bold" style={{ color: "hsl(var(--bull))" }}>{suffix}</span>
        </div>
        <div className="text-[10px] mt-0.5" style={{ color: "hsl(var(--foreground-2))" }}>dollar flow</div>
      </div>

      {/* Ratio badge */}
      <div className="w-16 shrink-0 text-right hidden sm:block">
        <span
          className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[12px] font-black"
          style={{
            background: item.relative_ratio >= 5
              ? "rgba(194,122,14,0.14)"
              : "rgba(0,0,0,0.06)",
            color: item.relative_ratio >= 5 ? "hsl(var(--amber))" : "hsl(var(--foreground))",
          }}
        >
          {item.relative_ratio >= 5 && <Zap className="w-3 h-3" />}
          {item.relative_ratio.toFixed(1)}×
        </span>
        <div className="text-[10px] mt-1" style={{ color: "hsl(var(--foreground-2))" }}>ratio</div>
      </div>

      {/* Actions */}
      <div className="shrink-0 flex gap-1">
        <CopyAlertBtn item={item} />
      </div>
    </div>
  );
}

// ─── Deep Dive Panel ──────────────────────────────────────────────────────────

function DeepDivePanel({ ticker, flow, onClose }: {
  ticker: string;
  flow: FlowAnomaly[];
  onClose: () => void;
}) {
  const items = flow.filter((f) => f.ticker === ticker);
  const totalDollar = items.reduce((s, f) => s + f.dollar_value, 0);
  const totalVol = items.reduce((s, f) => s + f.volume, 0);
  const calls = items.filter((f) => f.option_type === "call");
  const puts = items.filter((f) => f.option_type === "put");
  const callDollar = calls.reduce((s, f) => s + f.dollar_value, 0);
  const putDollar = puts.reduce((s, f) => s + f.dollar_value, 0);
  const avgPressure = items.length ? items.reduce((s, f) => s + f.buy_pressure, 0) / items.length : 0;
  const bias = callDollar >= putDollar ? "BULLISH" : "BEARISH";

  return (
    <div className="h-full overflow-y-auto" style={{ background: "hsl(var(--surface-0))" }}>
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3"
        style={{ background: "hsl(var(--surface-0))", borderBottom: "1px solid rgba(0,0,0,0.08)" }}>
        <div>
          <div className="text-[16px] font-black tracking-tight">{ticker}</div>
          <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>
            Ticker Deep Dive
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-black/8 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Bias badge */}
        <div className="flex items-center justify-center py-3 rounded-xl"
          style={{
            background: bias === "BULLISH" ? "rgba(33,139,77,0.1)" : "rgba(214,58,42,0.1)",
            border: `1px solid ${bias === "BULLISH" ? "rgba(33,139,77,0.3)" : "rgba(214,58,42,0.3)"}`,
          }}>
          <span className="text-[18px] font-black tracking-tight"
            style={{ color: bias === "BULLISH" ? "hsl(var(--bull))" : "hsl(var(--bear))" }}>
            {bias === "BULLISH" ? "↑" : "↓"} {bias}
          </span>
        </div>

        {/* KPIs */}
        {[
          { label: "Total Flow", value: formatDollar(totalDollar) },
          { label: "Total Volume", value: totalVol.toLocaleString() },
          { label: "Avg Buy Pressure", value: `${Math.round(avgPressure * 100)}%` },
          { label: "Signals", value: String(items.length) },
        ].map(({ label, value }) => (
          <div key={label} className="flex justify-between items-center py-2"
            style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
            <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "hsl(var(--foreground-2))" }}>{label}</span>
            <span className="text-[13px] font-black">{value}</span>
          </div>
        ))}

        {/* Call vs Put breakdown */}
        <div className="rounded-xl p-3 space-y-2" style={{ background: "rgba(0,0,0,0.04)" }}>
          <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>
            Call / Put Split
          </div>
          {totalDollar > 0 && (
            <>
              <div className="h-3 rounded-full overflow-hidden flex" style={{ background: "rgba(214,58,42,0.2)" }}>
                <div className="h-full rounded-full transition-all"
                  style={{ width: `${(callDollar / totalDollar) * 100}%`, background: "hsl(var(--bull))" }} />
              </div>
              <div className="flex justify-between text-[11px] font-semibold">
                <span style={{ color: "hsl(var(--bull))" }}>Calls {formatDollar(callDollar, true)}</span>
                <span style={{ color: "hsl(var(--bear))" }}>Puts {formatDollar(putDollar, true)}</span>
              </div>
            </>
          )}
        </div>

        {/* Individual contracts */}
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "hsl(var(--foreground-2))" }}>
            All Contracts
          </div>
          <div className="space-y-2">
            {items.map((f, i) => (
              <div key={i} className="p-2.5 rounded-lg"
                style={{ background: f.option_type === "call" ? "rgba(33,139,77,0.06)" : "rgba(214,58,42,0.06)", border: "1px solid rgba(0,0,0,0.06)" }}>
                <div className="flex justify-between items-start">
                  <span className="text-[12px] font-bold">${f.strike} {f.option_type.toUpperCase()} · {f.expiry}</span>
                  <span className="text-[12px] font-black" style={{ color: "hsl(var(--bull))" }}>{formatDollar(f.dollar_value, true)}</span>
                </div>
                <div className="flex gap-3 mt-1 text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>
                  <span>Vol {f.volume.toLocaleString()}</span>
                  <span>{f.relative_ratio.toFixed(1)}× avg</span>
                  <span>BP {Math.round(f.buy_pressure * 100)}%</span>
                  {f.is_hot && <span style={{ color: "hsl(var(--amber))" }}>🔥 HOT</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Sort Options ─────────────────────────────────────────────────────────────

type SortKey = "dollar_value" | "relative_ratio" | "volume";

function SortBtn({ current, value, label, onChange }: {
  current: SortKey; value: SortKey; label: string; onChange: (v: SortKey) => void;
}) {
  const active = current === value;
  return (
    <button
      onClick={() => onChange(value)}
      className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors"
      style={{
        background: active ? "hsl(var(--accent))" : "rgba(0,0,0,0.06)",
        color: active ? "#fff" : "hsl(var(--foreground-2))",
      }}
    >
      {active ? <ArrowDown className="w-3 h-3" /> : <ArrowUpDown className="w-3 h-3" />}
      {label}
    </button>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function FlowPage() {
  const [hotOnly, setHotOnly] = useState(false);
  const [optionFilter, setOptionFilter] = useState<"all" | "call" | "put">("all");
  const [minDollar, setMinDollar] = useState(0);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("dollar_value");
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [refreshKey, setRefreshKey] = useState(0);

  const { data: flow = [], isLoading, refetch } = useQuery({
    queryKey: ["terminal", "flow", refreshKey],
    queryFn: terminalApi.flow,
    refetchInterval: 300_000,
    staleTime: 60_000,
  });

  const handleRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
    setLastRefresh(new Date());
    refetch();
  }, [refetch]);

  // Derived
  const bullishFlow = flow.filter((f) => f.option_type === "call").reduce((s, f) => s + f.dollar_value, 0);
  const bearishFlow = flow.filter((f) => f.option_type === "put").reduce((s, f) => s + f.dollar_value, 0);
  const hottestTicker = flow.reduce(
    (best, f) => (f.is_hot && f.dollar_value > (best?.dollar_value ?? 0) ? f : best),
    null as FlowAnomaly | null
  );

  const maxDollar = flow.reduce((m, f) => Math.max(m, f.dollar_value), 0);

  const filtered = flow
    .filter((f) => {
      if (hotOnly && !f.is_hot) return false;
      if (optionFilter !== "all" && f.option_type !== optionFilter) return false;
      if (f.dollar_value < minDollar) return false;
      if (search && !f.ticker.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => b[sortBy] - a[sortBy]);

  const timeStr = lastRefresh.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: "hsl(var(--bg))" }}>
      <Topbar title="Unusual Flow Scanner" />

      <div className="flex flex-1 overflow-hidden">
        {/* Main content */}
        <div className={cn("flex flex-col flex-1 overflow-hidden transition-all", selectedTicker ? "mr-0" : "")}>
          <div className="flex-1 overflow-y-auto p-5 space-y-5">

            {/* ── Flow Summary Strip ── */}
            <div className="grid grid-cols-3 gap-3">
              {[
                {
                  label: "Total Bullish Flow",
                  icon: TrendingUp,
                  color: "hsl(var(--bull))",
                  bg: "rgba(33,139,77,0.08)",
                  border: "rgba(33,139,77,0.2)",
                  display: <AnimatedNumber value={bullishFlow / 1_000_000} prefix="$" suffix="M" decimals={2} />,
                },
                {
                  label: "Total Bearish Flow",
                  icon: TrendingDown,
                  color: "hsl(var(--bear))",
                  bg: "rgba(214,58,42,0.08)",
                  border: "rgba(214,58,42,0.2)",
                  display: <AnimatedNumber value={bearishFlow / 1_000_000} prefix="$" suffix="M" decimals={2} />,
                },
                {
                  label: "Hottest Ticker",
                  icon: Flame,
                  color: "hsl(var(--amber))",
                  bg: "rgba(194,122,14,0.08)",
                  border: "rgba(194,122,14,0.2)",
                  display: hottestTicker ? (
                    <span>{hottestTicker.ticker} · {formatDollar(hottestTicker.dollar_value, true)}</span>
                  ) : <span>—</span>,
                },
              ].map(({ label, icon: Icon, color, bg, border, display }) => (
                <div
                  key={label}
                  className="panel-glow flex items-center gap-3 p-4"
                  style={{ borderLeft: `3px solid ${color}` }}
                >
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: bg, border: `1px solid ${border}` }}>
                    <Icon className="w-4 h-4" style={{ color }} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--foreground-2))" }}>
                      {label}
                    </div>
                    <div className="text-[18px] font-black tracking-tight leading-none" style={{ color }}>
                      {display}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ── Heat Map ── */}
            <div className="panel-glow overflow-hidden">
              <div className="panel-header">
                <span className="text-[13px] font-semibold">Flow Heat Map</span>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: "rgba(33,139,77,0.4)" }} />
                    <span style={{ color: "hsl(var(--foreground-2))" }}>Calls</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: "rgba(214,58,42,0.4)" }} />
                    <span style={{ color: "hsl(var(--foreground-2))" }}>Puts</span>
                  </span>
                  <span style={{ color: "hsl(var(--foreground-2))" }}>· sized by $ flow</span>
                </div>
              </div>
              <div className="px-4 pb-4">
                {isLoading ? (
                  <div className="h-[180px] flex items-center justify-center text-[13px]"
                    style={{ color: "hsl(var(--foreground-2))" }}>Loading…</div>
                ) : (
                  <FlowHeatMap flow={flow} />
                )}
              </div>
            </div>

            {/* ── Filters + Controls ── */}
            <div className="panel-glow">
              <div className="panel-header">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} />
                  <span className="text-[13px] font-semibold">Filters</span>
                </div>
                <div className="flex items-center gap-2 text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>
                  <Activity className="w-3 h-3" />
                  Last refresh {timeStr}
                  <button
                    onClick={handleRefresh}
                    className="ml-1 p-1.5 rounded-lg transition-colors hover:bg-black/8"
                    title="Refresh"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="px-4 pb-4 flex flex-wrap gap-3 items-end">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search ticker…"
                    className="pl-8 pr-3 py-1.5 rounded-lg text-[12px] font-medium outline-none"
                    style={{
                      background: "rgba(0,0,0,0.06)",
                      border: "1px solid rgba(0,0,0,0.08)",
                      color: "hsl(var(--foreground))",
                      width: 140,
                    }}
                  />
                </div>

                {/* Hot toggle */}
                <button
                  onClick={() => setHotOnly((v) => !v)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors"
                  style={{
                    background: hotOnly ? "rgba(194,122,14,0.14)" : "rgba(0,0,0,0.06)",
                    color: hotOnly ? "hsl(var(--amber))" : "hsl(var(--foreground-2))",
                    border: hotOnly ? "1px solid rgba(194,122,14,0.3)" : "1px solid transparent",
                  }}
                >
                  <Flame className="w-3.5 h-3.5" />
                  HOT ONLY
                </button>

                {/* Call / Put filter */}
                <div className="flex rounded-lg overflow-hidden" style={{ border: "1px solid rgba(0,0,0,0.08)" }}>
                  {(["all", "call", "put"] as const).map((opt) => (
                    <button
                      key={opt}
                      onClick={() => setOptionFilter(opt)}
                      className="px-3 py-1.5 text-[11px] font-bold transition-colors"
                      style={{
                        background: optionFilter === opt
                          ? opt === "call" ? "hsl(var(--bull))" : opt === "put" ? "hsl(var(--bear))" : "hsl(var(--accent))"
                          : "transparent",
                        color: optionFilter === opt ? "#fff" : "hsl(var(--foreground-2))",
                      }}
                    >
                      {opt === "all" ? "ALL" : opt === "call" ? "↑ CALLS" : "↓ PUTS"}
                    </button>
                  ))}
                </div>

                {/* Min dollar slider */}
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>
                    Min Flow · {formatDollar(minDollar, true)}
                  </span>
                  <input
                    type="range" min={0} max={maxDollar || 5_000_000}
                    step={100_000} value={minDollar}
                    onChange={(e) => setMinDollar(Number(e.target.value))}
                    className="w-32 accent-current"
                    style={{ accentColor: "hsl(var(--accent))" }}
                  />
                </div>

                {/* Sort */}
                <div className="flex items-center gap-1.5 ml-auto">
                  <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>Sort:</span>
                  <SortBtn current={sortBy} value="dollar_value" label="$ Flow" onChange={setSortBy} />
                  <SortBtn current={sortBy} value="relative_ratio" label="Ratio" onChange={setSortBy} />
                  <SortBtn current={sortBy} value="volume" label="Volume" onChange={setSortBy} />
                </div>
              </div>
            </div>

            {/* ── Flow Feed ── */}
            <div className="panel-glow overflow-hidden">
              <div className="panel-header">
                <span className="text-[13px] font-semibold">Options Flow Feed</span>
                <span className="text-[11px] font-medium" style={{ color: "hsl(var(--foreground-2))" }}>
                  {filtered.length} signals · sorted by {sortBy === "dollar_value" ? "$ flow" : sortBy === "relative_ratio" ? "ratio" : "volume"}
                  {selectedTicker && (
                    <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold"
                      style={{ background: "rgba(0,113,227,0.1)", color: "hsl(var(--accent))" }}>
                      {selectedTicker} selected
                    </span>
                  )}
                </span>
              </div>
              <div>
                {isLoading ? (
                  <div className="py-16 text-center text-[13px]" style={{ color: "hsl(var(--foreground-2))" }}>
                    Loading flow data…
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="py-16 text-center text-[13px]" style={{ color: "hsl(var(--foreground-2))" }}>
                    No signals match your filters
                  </div>
                ) : (
                  filtered.map((item, i) => (
                    <FlowCard
                      key={`${item.ticker}-${item.strike}-${i}`}
                      item={item}
                      isSelected={selectedTicker === item.ticker}
                      onClick={() => setSelectedTicker((t) => t === item.ticker ? null : item.ticker)}
                    />
                  ))
                )}
              </div>
            </div>

          </div>
        </div>

        {/* ── Deep Dive Side Panel ── */}
        {selectedTicker && (
          <div
            className="w-72 shrink-0 overflow-hidden"
            style={{
              borderLeft: "1px solid rgba(0,0,0,0.08)",
              background: "hsl(var(--surface-0))",
            }}
          >
            <DeepDivePanel
              ticker={selectedTicker}
              flow={flow}
              onClose={() => setSelectedTicker(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
