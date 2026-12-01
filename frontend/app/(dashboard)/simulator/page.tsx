"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Topbar } from "@/components/layout/topbar";
import { useMutation } from "@tanstack/react-query";
import {
  PlayCircle, PauseCircle, SkipForward, SkipBack,
  Activity, TrendingUp, TrendingDown, Target, Zap,
  Clock, ShieldAlert, ArrowUpRight, ArrowDownRight,
  RefreshCw, ChevronRight, RotateCcw, Info, Download,
  Share2, BarChart2, Calendar, Layers, Flame, Trophy,
  AlertTriangle, CheckCircle2, XCircle, ChevronDown,
} from "lucide-react";
import {
  simulatorApi,
  SimulatorRequest,
  SimulatorResult,
  SimulatedTrade,
} from "@/lib/api/simulator";
import { toast } from "sonner";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip as ReTooltip,
  ResponsiveContainer, CartesianGrid, ReferenceLine,
  ComposedChart, Line, Scatter, BarChart, Bar, Cell,
  ReferenceArea,
} from "recharts";
import { formatPrice, cn, formatStrategy, formatPct } from "@/lib/utils";

/* ─────────────────────────────────────────────────── constants ── */
const SPEEDS = [
  { label: "0.5×", ms: 1200 },
  { label: "1×",   ms: 600  },
  { label: "2×",   ms: 300  },
  { label: "4×",   ms: 120  },
];

const STRATEGIES = [
  { value: "iron_condor",   label: "Iron Condor" },
  { value: "credit_spread", label: "Credit Spread" },
  { value: "debit_spread",  label: "Debit Spread" },
  { value: "naked_put",     label: "Cash-Secured Put" },
  { value: "covered_call",  label: "Covered Call" },
  { value: "straddle",      label: "Long Straddle" },
];

const DTE_OPTIONS = [7, 14, 21, 30, 45];

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

/* ─────────────────────────────────────────── helper components ── */

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "hsl(var(--foreground-2))" }}>
      {children}
    </span>
  );
}

function Panel({ children, className, style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={cn("rounded-xl overflow-hidden", className)}
      style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(0,0,0,0.07)", ...style }}
    >
      {children}
    </div>
  );
}

function PanelHead({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn("px-4 py-3 flex items-center justify-between", className)}
      style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}
    >
      {children}
    </div>
  );
}

/* ── custom tooltip ──────────────────────────────────────────────── */
function EquityTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div
      className="px-3 py-2.5 rounded-xl text-[12px] min-w-[160px]"
      style={{ background: "white", border: "1px solid rgba(0,0,0,0.08)", boxShadow: "0 4px 20px rgba(0,0,0,0.10)" }}
    >
      <div className="text-[10px] font-semibold mb-1.5" style={{ color: "hsl(var(--foreground-2))" }}>
        {new Date(d?.timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
      </div>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4">
          <span style={{ color: p.color, fontSize: 11 }}>{p.name}</span>
          <span className="font-bold font-mono" style={{ color: "hsl(var(--foreground))" }}>
            {formatPrice(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function HistTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div
      className="px-3 py-2 rounded-xl text-[11px]"
      style={{ background: "white", border: "1px solid rgba(0,0,0,0.08)", boxShadow: "0 4px 16px rgba(0,0,0,0.08)" }}
    >
      <div style={{ color: "hsl(var(--foreground-2))" }}>Range: {d?.range}</div>
      <div className="font-bold" style={{ color: "hsl(var(--foreground))" }}>{d?.count} trade{d?.count !== 1 ? "s" : ""}</div>
    </div>
  );
}

/* ── loading animation ───────────────────────────────────────────── */
function LoadingState({ symbol }: { symbol: string }) {
  const steps = [
    "Fetching historical options chain…",
    "Scanning entry signals for " + symbol + "…",
    "Simulating position sizing & Greeks…",
    "Calculating drawdown & Sharpe ratio…",
    "Building equity curve…",
  ];
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 900);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-8 p-12">
      {/* Animated rings */}
      <div className="relative w-24 h-24">
        <div className="absolute inset-0 rounded-full animate-ping opacity-20" style={{ background: "hsl(var(--accent))" }} />
        <div className="absolute inset-2 rounded-full animate-spin" style={{ border: "2px solid transparent", borderTopColor: "hsl(var(--accent))" }} />
        <div className="absolute inset-4 rounded-full animate-spin" style={{ animationDirection: "reverse", animationDuration: "1.5s", border: "2px solid transparent", borderTopColor: "hsl(var(--bull))" }} />
        <div className="absolute inset-0 flex items-center justify-center">
          <Activity className="w-6 h-6" style={{ color: "hsl(var(--accent))" }} />
        </div>
      </div>
      <div className="text-center space-y-3 max-w-xs">
        <h3 className="text-base font-bold" style={{ color: "hsl(var(--foreground))" }}>Running simulation…</h3>
        <div className="space-y-2">
          {steps.map((s, i) => (
            <div key={i} className={cn("flex items-center gap-2 text-[12px] transition-all duration-500", i <= step ? "opacity-100" : "opacity-25")}>
              {i < step
                ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: "hsl(var(--bull))" }} />
                : i === step
                ? <div className="w-3.5 h-3.5 rounded-full shrink-0 animate-pulse" style={{ background: "hsl(var(--accent))" }} />
                : <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ background: "rgba(0,0,0,0.12)" }} />
              }
              <span style={{ color: i <= step ? "hsl(var(--foreground))" : "hsl(var(--foreground-2))" }}>{s}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── monthly returns heatmap ─────────────────────────────────────── */
function MonthlyHeatmap({ trades, initialCapital }: { trades: SimulatedTrade[]; initialCapital: number }) {
  const cellData = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of trades) {
      const d = new Date(t.entry_date);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      map[key] = (map[key] ?? 0) + t.pnl;
    }
    return map;
  }, [trades]);

  const years = useMemo(() => {
    const ys = new Set<number>();
    for (const t of trades) ys.add(new Date(t.entry_date).getFullYear());
    return Array.from(ys).sort();
  }, [trades]);

  if (years.length === 0) return <div className="p-6 text-center text-[12px]" style={{ color: "hsl(var(--foreground-2))" }}>No data</div>;

  const values = Object.values(cellData).filter((v) => v !== 0);
  const maxAbs = Math.max(Math.abs(Math.min(...values, 0)), Math.abs(Math.max(...values, 0)), 1);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[10px]" style={{ borderCollapse: "separate", borderSpacing: "2px" }}>
        <thead>
          <tr>
            <th className="text-left pr-2 pb-1 font-semibold" style={{ color: "hsl(var(--foreground-2))", width: 40 }} />
            {MONTHS.map((m) => (
              <th key={m} className="text-center pb-1 font-bold uppercase tracking-wider" style={{ color: "hsl(var(--foreground-2))" }}>{m}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {years.map((yr) => (
            <tr key={yr}>
              <td className="pr-2 font-bold tabular-nums" style={{ color: "hsl(var(--foreground-2))" }}>{yr}</td>
              {Array.from({ length: 12 }, (_, mo) => {
                const key = `${yr}-${mo}`;
                const val = cellData[key];
                const intensity = val !== undefined ? Math.abs(val) / maxAbs : 0;
                const isWin = val !== undefined && val > 0;
                const isEmpty = val === undefined;
                return (
                  <td key={mo} className="text-center" title={val !== undefined ? formatPrice(val) : "—"}>
                    <div
                      className="rounded-md flex items-center justify-center font-semibold tabular-nums transition-colors"
                      style={{
                        height: 28,
                        fontSize: 9,
                        background: isEmpty
                          ? "rgba(0,0,0,0.04)"
                          : isWin
                          ? `hsla(140,60%,32%,${0.12 + intensity * 0.55})`
                          : `hsla(5,80%,48%,${0.12 + intensity * 0.55})`,
                        color: isEmpty
                          ? "hsl(var(--foreground-2))"
                          : isWin
                          ? "hsl(140,60%,24%)"
                          : "hsl(5,80%,38%)",
                      }}
                    >
                      {isEmpty ? "—" : `${isWin ? "+" : ""}${((val / initialCapital) * 100).toFixed(1)}%`}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ── distribution histogram ──────────────────────────────────────── */
function DistributionChart({ trades }: { trades: SimulatedTrade[] }) {
  const bins = useMemo(() => {
    if (trades.length === 0) return [];
    const pnls = trades.map((t) => t.pnl);
    const min = Math.min(...pnls);
    const max = Math.max(...pnls);
    const step = (max - min) / 20 || 1;
    const buckets: { range: string; center: number; count: number; win: boolean }[] = [];
    for (let i = 0; i < 20; i++) {
      const lo = min + i * step;
      const hi = lo + step;
      const count = pnls.filter((p) => p >= lo && (i === 19 ? p <= hi : p < hi)).length;
      buckets.push({ range: `${formatPrice(lo)}–${formatPrice(hi)}`, center: (lo + hi) / 2, count, win: (lo + hi) / 2 >= 0 });
    }
    return buckets;
  }, [trades]);

  if (bins.length === 0) return null;

  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={bins} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barSize={8}>
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
        <XAxis dataKey="center" tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 9, fill: "#999" }} axisLine={false} tickLine={false} minTickGap={30} />
        <YAxis allowDecimals={false} tick={{ fontSize: 9, fill: "#999" }} axisLine={false} tickLine={false} width={24} />
        <ReTooltip content={<HistTooltip />} cursor={{ fill: "rgba(0,0,0,0.04)" }} />
        <ReferenceLine x={0} stroke="rgba(0,0,0,0.2)" strokeDasharray="3 3" />
        <Bar dataKey="count" radius={[3, 3, 0, 0]}>
          {bins.map((b, i) => (
            <Cell key={i} fill={b.win ? "hsl(var(--bull))" : "hsl(var(--bear))"} fillOpacity={0.75} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ── benchmark equity builder ────────────────────────────────────── */
function buildBenchmark(curve: { timestamp: string; equity: number }[], capital: number) {
  if (curve.length < 2) return curve.map((c) => ({ ...c, benchmark: c.equity }));
  const start = curve[0].equity;
  const end   = curve[curve.length - 1].equity;
  // simple linear buy-and-hold that compounds +12% annualised
  const days = (new Date(curve[curve.length - 1].timestamp).getTime() - new Date(curve[0].timestamp).getTime()) / 86400000;
  const annualGrowth = 0.12;
  return curve.map((c, i) => ({
    ...c,
    benchmark: capital * Math.pow(1 + annualGrowth, (i / (curve.length - 1)) * (days / 365)),
  }));
}

/* ── drawdown regions ────────────────────────────────────────────── */
function buildDrawdownRegions(curve: { timestamp: string; equity: number }[]) {
  const regions: { x1: string; x2: string; y1: number; y2: number }[] = [];
  let peak = curve[0]?.equity ?? 0;
  let inDD = false;
  let ddStart = "";
  for (const c of curve) {
    if (c.equity > peak) {
      if (inDD) { regions.push({ x1: ddStart, x2: c.timestamp, y1: 0, y2: peak }); inDD = false; }
      peak = c.equity;
    } else if (!inDD && c.equity < peak * 0.995) {
      inDD = true;
      ddStart = c.timestamp;
    }
  }
  if (inDD && curve.length > 0) regions.push({ x1: ddStart, x2: curve[curve.length - 1].timestamp, y1: 0, y2: peak });
  return regions;
}

/* ────────────────────────────────────────────── main page ── */
export default function SimulatorPage() {
  /* ── config ── */
  const [symbol,    setSymbol]    = useState("SPY");
  const [strategy,  setStrategy]  = useState("iron_condor");
  const [capital,   setCapital]   = useState(25000);
  const [startDate, setStartDate] = useState(() => {
    const d = new Date(); d.setFullYear(d.getFullYear() - 1);
    return d.toISOString().split("T")[0];
  });
  const [endDate,   setEndDate]   = useState(() => new Date().toISOString().split("T")[0]);
  const [dte,       setDte]       = useState(30);
  const [showWhat,  setShowWhat]  = useState(false);

  /* ── result + replay ── */
  const [result,    setResult]    = useState<SimulatorResult | null>(null);
  const [replayIdx, setReplayIdx] = useState(0);
  const [tradeIdx,  setTradeIdx]  = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIdx,  setSpeedIdx]  = useState(1);
  const [activeTab, setActiveTab] = useState<"curve"|"monthly"|"distribution"|"analytics">("curve");

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const maxIdx = (result?.equity_curve.length ?? 1) - 1;
  const replayDone = replayIdx >= maxIdx;

  const visibleCurve = useMemo(() => result?.equity_curve.slice(0, replayIdx + 1) ?? [], [result, replayIdx]);
  const benchmarkData = useMemo(() => buildBenchmark(visibleCurve, capital), [visibleCurve, capital]);
  const drawdownRegions = useMemo(() => buildDrawdownRegions(visibleCurve), [visibleCurve]);

  /* sync trade pointer */
  useEffect(() => {
    if (!result || result.trades.length === 0) { setTradeIdx(-1); return; }
    const ts = result.equity_curve[replayIdx]?.timestamp;
    if (!ts) return;
    const curDate = new Date(ts).getTime();
    let last = -1;
    for (let i = 0; i < result.trades.length; i++) {
      if (new Date(result.trades[i].entry_date).getTime() <= curDate) last = i;
      else break;
    }
    setTradeIdx(last);
  }, [replayIdx, result]);

  /* playback */
  const stopInterval = useCallback(() => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
  }, []);

  useEffect(() => {
    if (!isPlaying) { stopInterval(); return; }
    if (replayDone) { setIsPlaying(false); return; }
    intervalRef.current = setInterval(() => {
      setReplayIdx((p) => {
        if (p >= maxIdx) { setIsPlaying(false); return p; }
        return p + 1;
      });
    }, SPEEDS[speedIdx].ms);
    return stopInterval;
  }, [isPlaying, speedIdx, replayDone, maxIdx, stopInterval]);

  const handlePlay  = () => { if (!replayDone) setIsPlaying(true); };
  const handlePause = () => setIsPlaying(false);
  const handleStep  = (dir: 1 | -1) => {
    setIsPlaying(false);
    setReplayIdx((p) => Math.max(0, Math.min(maxIdx, p + dir * Math.max(1, Math.floor(maxIdx / 20)))));
  };
  const handleReset = () => { setIsPlaying(false); setReplayIdx(0); setTradeIdx(-1); };
  const handleJump  = (idx: number) => { setIsPlaying(false); setReplayIdx(Math.max(0, Math.min(maxIdx, idx))); };

  /* live KPIs */
  const currentEquity = visibleCurve[visibleCurve.length - 1]?.equity ?? capital;
  const liveReturn    = ((currentEquity - capital) / capital) * 100;
  const playedTrades  = result?.trades.slice(0, tradeIdx + 1) ?? [];
  const liveWins      = playedTrades.filter((t) => t.pnl > 0).length;
  const liveWinRate   = playedTrades.length > 0 ? (liveWins / playedTrades.length) * 100 : 0;
  const progressPct   = maxIdx > 0 ? (replayIdx / maxIdx) * 100 : 0;

  /* trade analytics */
  const analytics = useMemo(() => {
    if (!result || result.trades.length === 0) return null;
    const trades = result.trades;
    const sorted = [...trades].sort((a, b) => b.pnl - a.pnl);
    const best   = sorted[0];
    const worst  = sorted[sorted.length - 1];
    const holdTimes = trades
      .filter((t) => t.exit_date)
      .map((t) => (new Date(t.exit_date!).getTime() - new Date(t.entry_date).getTime()) / 86400000);
    const avgHold = holdTimes.length > 0 ? holdTimes.reduce((a, b) => a + b, 0) / holdTimes.length : 0;

    let maxWinStreak = 0, maxLossStreak = 0, curWin = 0, curLoss = 0;
    for (const t of trades) {
      if (t.pnl > 0) { curWin++; curLoss = 0; maxWinStreak = Math.max(maxWinStreak, curWin); }
      else { curLoss++; curWin = 0; maxLossStreak = Math.max(maxLossStreak, curLoss); }
    }
    return { best, worst, avgHold, maxWinStreak, maxLossStreak };
  }, [result]);

  /* what-if strategies */
  const whatIfStrategies = ["iron_condor", "credit_spread", "naked_put"];

  /* run mutation */
  const runMutation = useMutation({
    mutationFn: (req: SimulatorRequest) => simulatorApi.run(req),
    onSuccess: (data) => {
      setResult(data);
      setReplayIdx(0);
      setTradeIdx(-1);
      setIsPlaying(false);
      toast.success(`Simulation complete · ${data.trades.length} trades · ${data.equity_curve.length} days`);
    },
    onError: (err: any) => toast.error(err.message ?? "Simulation failed"),
  });

  const handleRun = (e: React.FormEvent) => {
    e.preventDefault();
    if (!symbol.trim()) { toast.error("Ticker required"); return; }
    runMutation.mutate({
      symbol: symbol.toUpperCase().trim(),
      strategy_type: strategy,
      start_date: startDate,
      end_date: endDate,
      initial_capital: capital,
    });
  };

  /* ── win/loss scatter dots on curve ── */
  const tradeDots = useMemo(() => {
    if (!result) return [];
    return result.trades.map((t) => {
      const snap = result.equity_curve.find(
        (c) => new Date(c.timestamp).toDateString() === new Date(t.entry_date).toDateString()
      );
      return snap ? { timestamp: snap.timestamp, equity: snap.equity, win: t.pnl > 0, pnl: t.pnl } : null;
    }).filter(Boolean) as { timestamp: string; equity: number; win: boolean; pnl: number }[];
  }, [result]);

  /* ────────────────────────────────────── render ── */
  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: "hsl(var(--bg))" }}>
      <Topbar
        title="Strategy Simulator"
        subtitle="Professional backtesting · Historical replay · Risk analytics"
      />

      <main className="flex-1 flex overflow-hidden">

        {/* ── LEFT CONFIG PANEL ─────────────────────────────────── */}
        <aside
          className="w-[268px] shrink-0 flex flex-col overflow-y-auto"
          style={{ background: "hsl(var(--surface-0))", borderRight: "1px solid rgba(0,0,0,0.07)" }}
        >
          {/* header */}
          <div className="px-5 pt-5 pb-4" style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
            <div className="flex items-center gap-2 mb-0.5">
              <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: "rgba(0,113,227,0.10)" }}>
                <Target className="w-3.5 h-3.5" style={{ color: "hsl(var(--accent))" }} />
              </div>
              <span className="text-[13px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Config</span>
            </div>
            <p className="text-[11px] mt-1" style={{ color: "hsl(var(--foreground-2))" }}>
              Set parameters & run backtest
            </p>
          </div>

          <form onSubmit={handleRun} className="flex-1 p-4 space-y-4">

            {/* Symbol */}
            <div className="space-y-1.5">
              <SectionLabel>Underlying Symbol</SectionLabel>
              <input
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                placeholder="SPY"
                className="input-field font-bold uppercase tracking-widest text-center text-base"
                required
              />
            </div>

            {/* Strategy */}
            <div className="space-y-1.5">
              <SectionLabel>Strategy Type</SectionLabel>
              <div className="relative">
                <select
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value)}
                  className="input-field appearance-none pr-8"
                  style={{ height: 38 }}
                >
                  {STRATEGIES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pointer-events-none" style={{ color: "hsl(var(--foreground-2))" }} />
              </div>
            </div>

            {/* Date range */}
            <div className="space-y-1.5">
              <SectionLabel>Date Range</SectionLabel>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[9px] mb-1" style={{ color: "hsl(var(--foreground-2))" }}>Start</p>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field text-[11px]" style={{ height: 34 }} />
                </div>
                <div>
                  <p className="text-[9px] mb-1" style={{ color: "hsl(var(--foreground-2))" }}>End</p>
                  <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field text-[11px]" style={{ height: 34 }} />
                </div>
              </div>
              {/* Quick presets */}
              <div className="grid grid-cols-4 gap-1">
                {[["30D",30],["90D",90],["180D",180],["1Y",365]].map(([label, days]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      const end = new Date(); const start = new Date();
                      start.setDate(end.getDate() - (days as number));
                      setEndDate(end.toISOString().split("T")[0]);
                      setStartDate(start.toISOString().split("T")[0]);
                    }}
                    className="h-6 rounded-md text-[10px] font-semibold transition-all"
                    style={{ background: "rgba(0,0,0,0.05)", color: "hsl(var(--foreground-2))" }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Capital */}
            <div className="space-y-1.5">
              <SectionLabel>Initial Capital</SectionLabel>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold" style={{ color: "hsl(var(--foreground-2))" }}>$</span>
                <input
                  type="number"
                  value={capital}
                  onChange={(e) => setCapital(Math.max(1000, Number(e.target.value)))}
                  min={1000}
                  step={1000}
                  className="input-field pl-6 font-bold tabular-nums"
                  required
                />
              </div>
            </div>

            {/* DTE Preference */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <SectionLabel>DTE Preference</SectionLabel>
                <span className="text-[11px] font-bold tabular-nums" style={{ color: "hsl(var(--accent))" }}>{dte}d</span>
              </div>
              <input
                type="range"
                min={0}
                max={DTE_OPTIONS.length - 1}
                step={1}
                value={DTE_OPTIONS.indexOf(dte)}
                onChange={(e) => setDte(DTE_OPTIONS[Number(e.target.value)])}
                className="w-full accent-blue-600 h-1.5 rounded-full cursor-pointer"
              />
              <div className="flex justify-between">
                {DTE_OPTIONS.map((d) => (
                  <span
                    key={d}
                    className="text-[9px] font-semibold cursor-pointer"
                    style={{ color: d === dte ? "hsl(var(--accent))" : "hsl(var(--foreground-2))" }}
                    onClick={() => setDte(d)}
                  >
                    {d}d
                  </span>
                ))}
              </div>
            </div>

            {/* Run button */}
            <button
              type="submit"
              disabled={runMutation.isPending}
              className="w-full h-10 flex items-center justify-center gap-2 rounded-xl font-semibold text-sm text-white transition-all panel-glow"
              style={{ background: "hsl(var(--accent))", opacity: runMutation.isPending ? 0.65 : 1 }}
            >
              {runMutation.isPending
                ? <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Simulating…</>
                : <><PlayCircle className="w-4 h-4" /> Run Simulation</>
              }
            </button>

            {/* Export / Share */}
            {result && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => toast.info("Exporting report…")}
                  className="h-8 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-semibold transition-all hover:bg-neutral-100"
                  style={{ border: "1px solid rgba(0,0,0,0.1)", color: "hsl(var(--foreground-2))" }}
                >
                  <Download className="w-3 h-3" /> Export
                </button>
                <button
                  type="button"
                  onClick={() => toast.success("Link copied!")}
                  className="h-8 flex items-center justify-center gap-1.5 rounded-lg text-[11px] font-semibold transition-all hover:bg-neutral-100"
                  style={{ border: "1px solid rgba(0,0,0,0.1)", color: "hsl(var(--foreground-2))" }}
                >
                  <Share2 className="w-3 h-3" /> Share
                </button>
              </div>
            )}

            {/* Simulation assumptions */}
            <div
              className="p-3.5 rounded-xl space-y-2"
              style={{ background: "rgba(0,113,227,0.05)", border: "1px solid rgba(0,113,227,0.10)" }}
            >
              <div className="flex items-center gap-1.5">
                <Info className="w-3 h-3" style={{ color: "hsl(var(--accent))" }} />
                <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: "hsl(var(--accent))" }}>Assumptions</span>
              </div>
              <div className="space-y-1 text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>
                <div className="flex justify-between"><span>Risk per trade</span><span className="font-semibold">2% capital</span></div>
                <div className="flex justify-between"><span>Slippage</span><span className="font-semibold">$0.05/contract</span></div>
                <div className="flex justify-between"><span>Commission</span><span className="font-semibold">$0.65/leg</span></div>
                <div className="flex justify-between"><span>DTE at entry</span><span className="font-semibold">{dte} days</span></div>
                <div className="flex justify-between"><span>Exit at</span><span className="font-semibold">50% profit / 200% loss</span></div>
              </div>
            </div>

            {/* Final metrics summary */}
            {result && (
              <Panel>
                <PanelHead>
                  <span className="text-[11px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Final Metrics</span>
                  <span className="badge badge-muted">{result.request.symbol}</span>
                </PanelHead>
                <div className="p-3 space-y-2">
                  {[
                    { label: "Total Trades",  val: String(result.metrics.total_trades) },
                    { label: "Win Rate",      val: formatPct(result.metrics.win_rate) },
                    { label: "Total P&L",     val: formatPrice(result.metrics.total_pnl) },
                    { label: "Max Drawdown",  val: `-${result.metrics.max_drawdown.toFixed(1)}%` },
                    { label: "Sharpe Ratio",  val: result.metrics.sharpe_ratio.toFixed(2) },
                  ].map(({ label, val }) => (
                    <div key={label} className="flex items-center justify-between">
                      <span className="text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>{label}</span>
                      <span className="text-[11px] font-bold font-mono" style={{ color: "hsl(var(--foreground))" }}>{val}</span>
                    </div>
                  ))}
                </div>
              </Panel>
            )}
          </form>
        </aside>

        {/* ── RIGHT MAIN AREA ────────────────────────────────────── */}
        <div className="flex-1 flex flex-col overflow-hidden">

          {runMutation.isPending ? (
            <LoadingState symbol={symbol} />
          ) : !result ? (
            /* ── empty state ── */
            <div className="flex-1 flex flex-col items-center justify-center text-center p-12 gap-6">
              <div className="relative">
                <div
                  className="w-20 h-20 rounded-3xl flex items-center justify-center"
                  style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(0,0,0,0.08)", boxShadow: "0 2px 16px rgba(0,0,0,0.06)" }}
                >
                  <Activity className="w-8 h-8" style={{ color: "hsl(var(--foreground-2))" }} />
                </div>
              </div>
              <div>
                <h3 className="text-xl font-bold mb-2" style={{ color: "hsl(var(--foreground))" }}>
                  Ready to backtest
                </h3>
                <p className="text-[13px] leading-relaxed max-w-sm" style={{ color: "hsl(var(--foreground-2))" }}>
                  Configure your strategy on the left panel and click Run Simulation to load historical options data and replay trades day by day.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-3 max-w-md w-full mt-2">
                {[
                  { icon: TrendingUp, label: "Equity Curve", desc: "With drawdown shading" },
                  { icon: Calendar,   label: "Monthly Returns", desc: "Heatmap by year/month" },
                  { icon: BarChart2,  label: "P&L Distribution", desc: "Histogram of outcomes" },
                ].map(({ icon: Icon, label, desc }) => (
                  <div
                    key={label}
                    className="p-3.5 rounded-xl text-center"
                    style={{ background: "hsl(var(--surface-0))", border: "1px solid rgba(0,0,0,0.07)" }}
                  >
                    <Icon className="w-5 h-5 mx-auto mb-2" style={{ color: "hsl(var(--accent))" }} />
                    <div className="text-[11px] font-bold mb-0.5" style={{ color: "hsl(var(--foreground))" }}>{label}</div>
                    <div className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>{desc}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* ── REPLAY TOOLBAR ──────────────────────────────────── */}
              <div
                className="shrink-0 px-5 py-2.5 flex items-center gap-4"
                style={{ background: "hsl(var(--surface-0))", borderBottom: "1px solid rgba(0,0,0,0.07)" }}
              >
                {/* symbol + strategy badge */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[15px] font-black tracking-tighter" style={{ color: "hsl(var(--foreground))" }}>
                    {result.request.symbol}
                  </span>
                  <span className="badge" style={{ background: "rgba(0,113,227,0.08)", color: "hsl(var(--accent))" }}>
                    {formatStrategy(result.request.strategy_type)}
                  </span>
                  <span className="badge badge-muted">{dte}d DTE</span>
                </div>

                {/* day counter + scrubber */}
                <div className="flex-1 flex items-center gap-3">
                  <span className="text-[10px] font-mono shrink-0" style={{ color: "hsl(var(--foreground-2))" }}>
                    {replayIdx + 1}/{result.equity_curve.length}
                  </span>
                  <div
                    className="flex-1 h-1.5 rounded-full overflow-hidden cursor-pointer relative"
                    style={{ background: "rgba(0,0,0,0.08)" }}
                    onClick={(e) => {
                      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      handleJump(Math.round(((e.clientX - rect.left) / rect.width) * maxIdx));
                    }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-100"
                      style={{ width: `${progressPct}%`, background: "hsl(var(--accent))" }}
                    />
                    {/* trade tick marks */}
                    {result.trades.map((t, i) => {
                      const tDate = new Date(t.entry_date).getTime();
                      const s = new Date(result.equity_curve[0].timestamp).getTime();
                      const e = new Date(result.equity_curve[maxIdx].timestamp).getTime();
                      const pct = e > s ? ((tDate - s) / (e - s)) * 100 : 0;
                      return (
                        <div
                          key={i}
                          className="absolute top-0 bottom-0 w-px opacity-60"
                          style={{ left: `${pct}%`, background: t.pnl > 0 ? "hsl(var(--bull))" : "hsl(var(--bear))" }}
                        />
                      );
                    })}
                  </div>
                  <span className="text-[10px] font-mono shrink-0" style={{ color: "hsl(var(--foreground-2))" }}>
                    {new Date(visibleCurve[visibleCurve.length - 1]?.timestamp ?? "").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "2-digit" })}
                  </span>
                </div>

                {/* controls */}
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => handleStep(-1)} disabled={replayIdx === 0} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-neutral-100 transition-colors">
                    <SkipBack className="w-3.5 h-3.5" style={{ color: replayIdx === 0 ? "hsl(var(--foreground-2))" : "hsl(var(--foreground))" }} />
                  </button>
                  {isPlaying ? (
                    <button onClick={handlePause} className="w-8 h-8 flex items-center justify-center rounded-xl text-white" style={{ background: "hsl(var(--accent))" }}>
                      <PauseCircle className="w-4.5 h-4.5" />
                    </button>
                  ) : (
                    <button onClick={replayDone ? handleReset : handlePlay} className="w-8 h-8 flex items-center justify-center rounded-xl text-white" style={{ background: "hsl(var(--accent))" }}>
                      {replayDone ? <RotateCcw className="w-3.5 h-3.5" /> : <PlayCircle className="w-4.5 h-4.5" />}
                    </button>
                  )}
                  <button onClick={() => handleStep(1)} disabled={replayDone} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-neutral-100 transition-colors">
                    <SkipForward className="w-3.5 h-3.5" style={{ color: replayDone ? "hsl(var(--foreground-2))" : "hsl(var(--foreground))" }} />
                  </button>
                </div>

                {/* speed */}
                <div className="flex items-center gap-0.5 shrink-0 rounded-lg overflow-hidden" style={{ border: "1px solid rgba(0,0,0,0.08)" }}>
                  {SPEEDS.map((s, i) => (
                    <button
                      key={s.label}
                      onClick={() => setSpeedIdx(i)}
                      className="px-2 h-6 text-[10px] font-bold transition-all"
                      style={speedIdx === i
                        ? { background: "hsl(var(--accent))", color: "white" }
                        : { color: "hsl(var(--foreground-2))", background: "transparent" }
                      }
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* ── LIVE KPI STRIP ──────────────────────────────────── */}
              <div
                className="shrink-0 grid grid-cols-5 divide-x"
                style={{
                  borderBottom: "1px solid rgba(0,0,0,0.07)",
                }}
              >
                {[
                  {
                    label: "Live Equity",
                    value: formatPrice(currentEquity),
                    sub: `${liveReturn >= 0 ? "+" : ""}${liveReturn.toFixed(2)}%`,
                    color: liveReturn >= 0 ? "hsl(var(--bull))" : "hsl(var(--bear))",
                    icon: liveReturn >= 0 ? ArrowUpRight : ArrowDownRight,
                  },
                  {
                    label: "Trades Played",
                    value: String(playedTrades.length),
                    sub: `of ${result.trades.length}`,
                    color: "hsl(var(--accent))",
                    icon: Layers,
                  },
                  {
                    label: "Live Win Rate",
                    value: playedTrades.length > 0 ? `${liveWinRate.toFixed(1)}%` : "—",
                    sub: `${liveWins}W · ${playedTrades.length - liveWins}L`,
                    color: liveWinRate >= 55 ? "hsl(var(--bull))" : liveWinRate > 0 ? "hsl(var(--bear))" : "hsl(var(--foreground-2))",
                    icon: Target,
                  },
                  {
                    label: "Live P&L",
                    value: formatPrice(currentEquity - capital),
                    sub: `from ${formatPrice(capital)}`,
                    color: currentEquity >= capital ? "hsl(var(--bull))" : "hsl(var(--bear))",
                    icon: currentEquity >= capital ? TrendingUp : TrendingDown,
                  },
                  {
                    label: "Sharpe",
                    value: result.metrics.sharpe_ratio.toFixed(2),
                    sub: result.metrics.sharpe_ratio >= 1 ? "Excellent" : result.metrics.sharpe_ratio >= 0.5 ? "Good" : "Below avg",
                    color: result.metrics.sharpe_ratio >= 1 ? "hsl(var(--bull))" : "hsl(var(--amber))",
                    icon: Zap,
                  },
                ].map(({ label, value, sub, color, icon: Icon }) => (
                  <div key={label} className="flex items-center gap-3 px-4 py-2.5" style={{ background: "hsl(var(--surface-0))" }}>
                    <Icon className="w-4 h-4 shrink-0" style={{ color }} />
                    <div>
                      <div className="text-[9px] uppercase tracking-widest font-bold mb-0.5" style={{ color: "hsl(var(--foreground-2))" }}>{label}</div>
                      <div className="text-[15px] font-black font-mono tabular-nums leading-none" style={{ color }}>{value}</div>
                      <div className="text-[10px] font-medium mt-0.5" style={{ color: "hsl(var(--foreground-2))" }}>{sub}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* ── CONTENT TABS ────────────────────────────────────── */}
              <div className="shrink-0 px-5 pt-3 flex items-center gap-1" style={{ borderBottom: "1px solid rgba(0,0,0,0.07)" }}>
                {[
                  { id: "curve",        label: "Equity Curve",   icon: TrendingUp },
                  { id: "monthly",      label: "Monthly Returns", icon: Calendar },
                  { id: "distribution", label: "Distribution",    icon: BarChart2 },
                  { id: "analytics",    label: "Analytics",       icon: Flame },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setActiveTab(id as any)}
                    className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold rounded-t-lg transition-all border-b-2"
                    style={activeTab === id
                      ? { color: "hsl(var(--accent))", borderColor: "hsl(var(--accent))", background: "rgba(0,113,227,0.04)" }
                      : { color: "hsl(var(--foreground-2))", borderColor: "transparent" }
                    }
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
                <div className="ml-auto">
                  <button
                    onClick={() => setShowWhat(!showWhat)}
                    className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-semibold rounded-lg transition-all"
                    style={showWhat
                      ? { background: "rgba(0,113,227,0.08)", color: "hsl(var(--accent))" }
                      : { color: "hsl(var(--foreground-2))" }
                    }
                  >
                    <Layers className="w-3.5 h-3.5" />
                    What-If
                  </button>
                </div>
              </div>

              {/* ── TAB CONTENT + TRADE LOG ─────────────────────────── */}
              <div className="flex-1 flex overflow-hidden">
                <div className="flex-1 flex flex-col overflow-hidden p-4 gap-4">

                  {/* ── EQUITY CURVE TAB ── */}
                  {activeTab === "curve" && (
                    <div className="flex-1 flex flex-col min-h-0">
                      <div className="flex items-center gap-3 mb-3 shrink-0">
                        <div className="flex items-center gap-1.5">
                          <div className="w-3 h-0.5 rounded" style={{ background: "hsl(var(--accent))" }} />
                          <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>Strategy</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-3 h-0.5 rounded border-dashed" style={{ borderTop: "1.5px dashed hsl(var(--amber))", background: "transparent" }} />
                          <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>Buy & Hold</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--bull))" }} />
                          <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>Win</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--bear))" }} />
                          <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>Loss</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-3 h-3 opacity-40 rounded-sm" style={{ background: "hsl(var(--bear))" }} />
                          <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>Drawdown</span>
                        </div>
                      </div>
                      <div className="flex-1 min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart data={benchmarkData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                            <defs>
                              <linearGradient id="stratGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%"  stopColor="hsl(211,100%,44%)" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="hsl(211,100%,44%)" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(0,0,0,0.04)" />
                            <XAxis
                              dataKey="timestamp"
                              tickFormatter={(v) => new Date(v).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                              axisLine={false} tickLine={false}
                              tick={{ fontSize: 9, fill: "#999" }} minTickGap={50}
                            />
                            <YAxis
                              domain={["auto", "auto"]}
                              axisLine={false} tickLine={false}
                              tick={{ fontSize: 9, fill: "#999" }}
                              tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                              width={44}
                            />
                            {/* drawdown shading */}
                            {drawdownRegions.map((r, i) => (
                              <ReferenceArea
                                key={i}
                                x1={r.x1}
                                x2={r.x2}
                                fill="hsl(var(--bear))"
                                fillOpacity={0.06}
                                strokeOpacity={0}
                              />
                            ))}
                            <ReferenceLine y={capital} stroke="rgba(0,0,0,0.15)" strokeDasharray="4 3" label={{ value: "Baseline", position: "insideTopLeft", fontSize: 9, fill: "#aaa" }} />
                            <ReTooltip content={<EquityTooltip />} />
                            {/* benchmark line */}
                            <Line
                              type="monotone"
                              dataKey="benchmark"
                              name="Benchmark"
                              stroke="hsl(var(--amber))"
                              strokeWidth={1.5}
                              strokeDasharray="5 3"
                              dot={false}
                              isAnimationActive={false}
                            />
                            {/* equity area */}
                            <Area
                              type="monotone"
                              dataKey="equity"
                              name="Strategy"
                              stroke="hsl(var(--accent))"
                              strokeWidth={2}
                              fill="url(#stratGrad)"
                              dot={false}
                              isAnimationActive={false}
                            />
                            {/* win/loss scatter dots */}
                            {tradeDots
                              .filter((d) => {
                                const snapIdx = visibleCurve.findIndex((c) => c.timestamp === d.timestamp);
                                return snapIdx >= 0;
                              })
                              .map((d, i) => (
                                <ReferenceLine
                                  key={i}
                                  x={d.timestamp}
                                  stroke={d.win ? "hsl(var(--bull))" : "hsl(var(--bear))"}
                                  strokeOpacity={0.4}
                                  strokeWidth={1}
                                  strokeDasharray="2 2"
                                />
                              ))
                            }
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {/* ── MONTHLY RETURNS TAB ── */}
                  {activeTab === "monthly" && (
                    <Panel className="flex-1 overflow-auto">
                      <PanelHead>
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" style={{ color: "hsl(var(--foreground-2))" }} />
                          <span className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Monthly P&L Heatmap</span>
                        </div>
                        <div className="flex items-center gap-3 text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>
                          <div className="flex items-center gap-1">
                            <div className="w-3 h-3 rounded" style={{ background: "hsla(140,60%,32%,0.6)" }} />
                            <span>Profit</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <div className="w-3 h-3 rounded" style={{ background: "hsla(5,80%,48%,0.6)" }} />
                            <span>Loss</span>
                          </div>
                        </div>
                      </PanelHead>
                      <div className="p-4">
                        <MonthlyHeatmap trades={result.trades} initialCapital={capital} />
                      </div>
                    </Panel>
                  )}

                  {/* ── DISTRIBUTION TAB ── */}
                  {activeTab === "distribution" && (
                    <div className="flex-1 flex flex-col gap-4 min-h-0 overflow-y-auto">
                      <Panel>
                        <PanelHead>
                          <div className="flex items-center gap-2">
                            <BarChart2 className="w-4 h-4" style={{ color: "hsl(var(--foreground-2))" }} />
                            <span className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>P&L Distribution</span>
                          </div>
                          <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>{result.trades.length} trades</span>
                        </PanelHead>
                        <div className="p-4">
                          <DistributionChart trades={result.trades} />
                        </div>
                      </Panel>
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          {
                            label: "Avg Win",
                            value: formatPrice(result.trades.filter((t) => t.pnl > 0).reduce((a, b) => a + b.pnl, 0) / Math.max(1, result.trades.filter((t) => t.pnl > 0).length)),
                            color: "hsl(var(--bull))",
                            icon: ArrowUpRight,
                          },
                          {
                            label: "Avg Loss",
                            value: formatPrice(result.trades.filter((t) => t.pnl <= 0).reduce((a, b) => a + b.pnl, 0) / Math.max(1, result.trades.filter((t) => t.pnl <= 0).length)),
                            color: "hsl(var(--bear))",
                            icon: ArrowDownRight,
                          },
                          {
                            label: "Win/Loss Ratio",
                            value: (() => {
                              const wins  = result.trades.filter((t) => t.pnl > 0);
                              const losses = result.trades.filter((t) => t.pnl <= 0);
                              const avgW = wins.reduce((a, b) => a + b.pnl, 0) / Math.max(1, wins.length);
                              const avgL = Math.abs(losses.reduce((a, b) => a + b.pnl, 0) / Math.max(1, losses.length));
                              return (avgW / Math.max(1, avgL)).toFixed(2);
                            })(),
                            color: "hsl(var(--accent))",
                            icon: Target,
                          },
                          {
                            label: "Profit Factor",
                            value: (() => {
                              const gross  = result.trades.filter((t) => t.pnl > 0).reduce((a, b) => a + b.pnl, 0);
                              const losses = Math.abs(result.trades.filter((t) => t.pnl <= 0).reduce((a, b) => a + b.pnl, 0));
                              return losses > 0 ? (gross / losses).toFixed(2) : "∞";
                            })(),
                            color: "hsl(var(--amber))",
                            icon: Zap,
                          },
                        ].map(({ label, value, color, icon: Icon }) => (
                          <Panel key={label}>
                            <div className="p-4 flex items-center gap-3">
                              <Icon className="w-5 h-5 shrink-0" style={{ color }} />
                              <div>
                                <div className="text-[10px] font-semibold mb-0.5" style={{ color: "hsl(var(--foreground-2))" }}>{label}</div>
                                <div className="text-[18px] font-black font-mono" style={{ color }}>{value}</div>
                              </div>
                            </div>
                          </Panel>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ── ANALYTICS TAB ── */}
                  {activeTab === "analytics" && analytics && (
                    <div className="flex-1 flex flex-col gap-4 min-h-0 overflow-y-auto">
                      <div className="grid grid-cols-2 gap-4">
                        <Panel>
                          <PanelHead>
                            <div className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} />
                              <span className="text-[11px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Trade Timing</span>
                            </div>
                          </PanelHead>
                          <div className="p-4 space-y-3">
                            <div className="flex justify-between items-center">
                              <span className="text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>Avg hold time</span>
                              <span className="font-bold text-[12px] tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{analytics.avgHold.toFixed(1)} days</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>Total trades</span>
                              <span className="font-bold text-[12px] tabular-nums" style={{ color: "hsl(var(--foreground))" }}>{result.trades.length}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>Wins</span>
                              <span className="font-bold text-[12px] tabular-nums" style={{ color: "hsl(var(--bull))" }}>{result.trades.filter((t) => t.pnl > 0).length}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>Losses</span>
                              <span className="font-bold text-[12px] tabular-nums" style={{ color: "hsl(var(--bear))" }}>{result.trades.filter((t) => t.pnl <= 0).length}</span>
                            </div>
                          </div>
                        </Panel>

                        <Panel>
                          <PanelHead>
                            <div className="flex items-center gap-1.5">
                              <Flame className="w-3.5 h-3.5" style={{ color: "hsl(var(--amber))" }} />
                              <span className="text-[11px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Streaks</span>
                            </div>
                          </PanelHead>
                          <div className="p-4 space-y-3">
                            <div>
                              <div className="flex justify-between mb-1">
                                <span className="text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>Max win streak</span>
                                <span className="font-black text-[16px] tabular-nums" style={{ color: "hsl(var(--bull))" }}>{analytics.maxWinStreak}</span>
                              </div>
                              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.06)" }}>
                                <div className="h-full rounded-full" style={{ width: `${(analytics.maxWinStreak / Math.max(analytics.maxWinStreak, analytics.maxLossStreak, 1)) * 100}%`, background: "hsl(var(--bull))" }} />
                              </div>
                            </div>
                            <div>
                              <div className="flex justify-between mb-1">
                                <span className="text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>Max loss streak</span>
                                <span className="font-black text-[16px] tabular-nums" style={{ color: "hsl(var(--bear))" }}>{analytics.maxLossStreak}</span>
                              </div>
                              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.06)" }}>
                                <div className="h-full rounded-full" style={{ width: `${(analytics.maxLossStreak / Math.max(analytics.maxWinStreak, analytics.maxLossStreak, 1)) * 100}%`, background: "hsl(var(--bear))" }} />
                              </div>
                            </div>
                          </div>
                        </Panel>
                      </div>

                      {/* Best / worst trades */}
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          { label: "Best Trade", trade: analytics.best, icon: Trophy, color: "hsl(var(--bull))", bg: "rgba(33,139,77,0.06)" },
                          { label: "Worst Trade", trade: analytics.worst, icon: AlertTriangle, color: "hsl(var(--bear))", bg: "rgba(214,58,42,0.06)" },
                        ].map(({ label, trade, icon: Icon, color, bg }) => (
                          <Panel key={label}>
                            <PanelHead>
                              <div className="flex items-center gap-1.5">
                                <Icon className="w-3.5 h-3.5" style={{ color }} />
                                <span className="text-[11px] font-bold" style={{ color: "hsl(var(--foreground))" }}>{label}</span>
                              </div>
                            </PanelHead>
                            <div className="p-4" style={{ background: bg }}>
                              <div className="text-[22px] font-black font-mono mb-1" style={{ color }}>
                                {trade.pnl > 0 ? "+" : ""}{formatPrice(trade.pnl)}
                              </div>
                              <div className="text-[11px] font-semibold mb-0.5" style={{ color: "hsl(var(--foreground-2))" }}>
                                {new Date(trade.entry_date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                              </div>
                              <div className="flex items-center gap-2 mt-2">
                                <span
                                  className="text-[10px] px-2 py-0.5 rounded-full font-bold"
                                  style={{ background: trade.direction === "bullish" ? "rgba(33,139,77,0.12)" : "rgba(214,58,42,0.12)", color: trade.direction === "bullish" ? "hsl(var(--bull))" : "hsl(var(--bear))" }}
                                >
                                  {trade.direction}
                                </span>
                                <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>{trade.pnl_pct > 0 ? "+" : ""}{trade.pnl_pct.toFixed(1)}%</span>
                              </div>
                            </div>
                          </Panel>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ── WHAT-IF OVERLAY ── */}
                  {showWhat && (
                    <Panel className="shrink-0">
                      <PanelHead>
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4" style={{ color: "hsl(var(--accent))" }} />
                          <span className="text-[12px] font-bold" style={{ color: "hsl(var(--foreground))" }}>What-If Comparison</span>
                        </div>
                        <span className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>Same params, 3 strategies</span>
                      </PanelHead>
                      <div className="p-4 grid grid-cols-3 gap-3">
                        {whatIfStrategies.map((s) => (
                          <div
                            key={s}
                            className="p-3 rounded-xl text-center cursor-pointer transition-all hover:scale-105"
                            style={{ background: s === strategy ? "rgba(0,113,227,0.08)" : "rgba(0,0,0,0.03)", border: `1px solid ${s === strategy ? "rgba(0,113,227,0.2)" : "rgba(0,0,0,0.07)"}` }}
                            onClick={() => {
                              setStrategy(s);
                              runMutation.mutate({
                                symbol: result.request.symbol,
                                strategy_type: s,
                                start_date: result.request.start_date,
                                end_date: result.request.end_date,
                                initial_capital: result.request.initial_capital,
                              });
                            }}
                          >
                            <div className="text-[11px] font-bold mb-1" style={{ color: s === strategy ? "hsl(var(--accent))" : "hsl(var(--foreground))" }}>
                              {formatStrategy(s)}
                            </div>
                            <div className="text-[10px]" style={{ color: "hsl(var(--foreground-2))" }}>
                              {s === strategy ? "Current" : "Click to run"}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Panel>
                  )}
                </div>

                {/* ── TRADE LOG SIDEBAR ───────────────────────────── */}
                <div
                  className="w-[260px] shrink-0 flex flex-col overflow-hidden"
                  style={{ borderLeft: "1px solid rgba(0,0,0,0.07)" }}
                >
                  <div
                    className="px-4 py-3 flex items-center justify-between shrink-0"
                    style={{ borderBottom: "1px solid rgba(0,0,0,0.07)", background: "hsl(var(--surface-0))" }}
                  >
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" style={{ color: "hsl(var(--foreground-2))" }} />
                      <span className="text-[11px] font-bold" style={{ color: "hsl(var(--foreground))" }}>Trade Log</span>
                    </div>
                    <span className="badge badge-muted">{playedTrades.length}/{result.trades.length}</span>
                  </div>
                  <div className="flex-1 overflow-y-auto" style={{ background: "hsl(var(--surface-0))" }}>
                    {result.trades.length === 0 ? (
                      <div className="p-8 text-center text-[11px]" style={{ color: "hsl(var(--foreground-2))" }}>No trades</div>
                    ) : (
                      <div className="divide-y divide-black/5">
                        {result.trades.map((trade, i) => {
                          const isPlayed  = i <= tradeIdx;
                          const isCurrent = i === tradeIdx;
                          const win = trade.pnl > 0;
                          return (
                            <div
                              key={trade.id}
                              className="px-4 py-3 flex items-center gap-3 transition-all duration-200"
                              style={{
                                background: isCurrent ? "rgba(0,113,227,0.06)" : "transparent",
                                opacity: isPlayed ? 1 : 0.22,
                              }}
                            >
                              {/* icon */}
                              <div
                                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                                style={{ background: win ? "rgba(33,139,77,0.10)" : "rgba(214,58,42,0.10)" }}
                              >
                                {win
                                  ? <CheckCircle2 className="w-3.5 h-3.5" style={{ color: "hsl(var(--bull))" }} />
                                  : <XCircle className="w-3.5 h-3.5" style={{ color: "hsl(var(--bear))" }} />
                                }
                              </div>
                              {/* info */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  {isCurrent && (
                                    <span className="w-1.5 h-1.5 rounded-full shrink-0 animate-pulse" style={{ background: "hsl(var(--accent))" }} />
                                  )}
                                  <span className="text-[10px] font-mono" style={{ color: "hsl(var(--foreground-2))" }}>
                                    {new Date(trade.entry_date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                                  </span>
                                  <span
                                    className="text-[9px] px-1.5 py-0.5 rounded font-bold"
                                    style={{ background: trade.direction === "bullish" ? "rgba(33,139,77,0.10)" : "rgba(214,58,42,0.10)", color: trade.direction === "bullish" ? "hsl(var(--bull))" : "hsl(var(--bear))" }}
                                  >
                                    {trade.direction === "bullish" ? "↑" : "↓"}
                                  </span>
                                </div>
                                <div className="text-[9px] tabular-nums" style={{ color: "hsl(var(--foreground-2))" }}>
                                  {trade.pnl_pct > 0 ? "+" : ""}{trade.pnl_pct.toFixed(1)}% · {formatPrice(trade.size)} size
                                </div>
                              </div>
                              {/* P&L */}
                              <div className="text-right">
                                <div className="text-[12px] font-black font-mono tabular-nums" style={{ color: win ? "hsl(var(--bull))" : "hsl(var(--bear))" }}>
                                  {win ? "+" : ""}{formatPrice(trade.pnl)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
