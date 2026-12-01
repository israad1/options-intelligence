"use client";
/**
 * What-If Panel — interactive sliders to stress-test a recommendation.
 * Calls GET /recommendations/{id}/what-if with debounced query params.
 * Shows baseline vs adjusted factor scores side by side.
 */
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";

interface WhatIfResponse {
  baseline_confidence: number;
  what_if_confidence: number;
  confidence_delta: number;
  adjusted_price: number;
  adjusted_iv: number;
  adjusted_iv_rank: number;
  dte_days: number;
  factor_scores: Record<string, number>;
  baseline_factor_scores: Record<string, number>;
  factor_deltas: Record<string, number>;
  adjusted_max_loss: number | null;
  adjusted_max_gain: number | null;
}

interface WhatIfPanelProps {
  recommendationId: string;
  symbol: string;
  baselineConfidence: number;
}

// Debounce hook
function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

const FACTOR_LABELS: Record<string, string> = {
  iv_score: "IV Rank",
  hv_iv_score: "HV/IV",
  technical_score: "Technical",
  liquidity_score: "Liquidity",
  event_risk_score: "Event Risk",
  portfolio_conflict_score: "Port. Conflict",
};

export function WhatIfPanel({ recommendationId, symbol, baselineConfidence }: WhatIfPanelProps) {
  const [priceChange, setPriceChange] = useState(0);      // -50 to +50 (percent)
  const [ivChange, setIvChange] = useState(0);            // -50 to +100 (percent)
  const [dteDays, setDteDays] = useState(30);             // 1 to 60

  const debouncedPrice = useDebounce(priceChange, 200);
  const debouncedIv = useDebounce(ivChange, 200);
  const debouncedDte = useDebounce(dteDays, 200);

  const isBaseline = debouncedPrice === 0 && debouncedIv === 0 && debouncedDte === 30;

  const { data, isFetching } = useQuery<WhatIfResponse>({
    queryKey: ["what-if", recommendationId, debouncedPrice, debouncedIv, debouncedDte],
    queryFn: () =>
      apiClient.get(`/recommendations/${recommendationId}/what-if`, {
        params: {
          price_change_pct: debouncedPrice / 100,
          iv_change_pct: debouncedIv / 100,
          dte_days: debouncedDte,
        },
      }).then((r) => r.data),
    enabled: !isBaseline,
    staleTime: 30_000,
  });

  const handleReset = () => {
    setPriceChange(0);
    setIvChange(0);
    setDteDays(30);
  };

  const confidenceDelta = data?.confidence_delta ?? 0;
  const whatIfScore = data?.what_if_confidence ?? baselineConfidence;

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="section-label">What-If Simulator</span>
        <div className="flex items-center gap-2">
          {isFetching && <RefreshCw className="w-3 h-3 animate-spin text-muted-foreground" />}
          {!isBaseline && (
            <button
              onClick={handleReset}
              className="text-2xs font-mono text-muted-foreground hover:text-accent-electric transition-colors uppercase tracking-wide"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-5">
        {/* Sliders */}
        <div className="space-y-4">
          <WhatIfSlider
            label="Price Change"
            value={priceChange}
            min={-50}
            max={50}
            step={1}
            format={(v) => `${v > 0 ? "+" : ""}${v}%`}
            onChange={setPriceChange}
            positiveColor="text-bull"
            negativeColor="text-bear"
            zeroLabel="Flat"
          />
          <WhatIfSlider
            label="IV Change"
            value={ivChange}
            min={-50}
            max={100}
            step={5}
            format={(v) => `${v > 0 ? "+" : ""}${v}%`}
            onChange={setIvChange}
            positiveColor="text-neutral"
            negativeColor="text-accent-electric"
            zeroLabel="Unchanged"
          />
          <WhatIfSlider
            label="Days to Expiry"
            value={dteDays}
            min={1}
            max={60}
            step={1}
            format={(v) => `${v}d`}
            onChange={setDteDays}
            showZeroLine={false}
          />
        </div>

        {/* Score comparison */}
        <div className="border-t border-border pt-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground mb-1">
                Baseline Score
              </div>
              <div className="text-2xl font-mono font-bold tabular-nums">
                {baselineConfidence.toFixed(0)}
              </div>
            </div>
            <div className="text-muted-foreground text-xl pt-2">→</div>
            <div className="text-right">
              <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground mb-1">
                What-If Score
              </div>
              <div className={cn(
                "text-2xl font-mono font-bold tabular-nums",
                isBaseline ? "" : confidenceDelta > 0 ? "text-bull" : confidenceDelta < 0 ? "text-bear" : ""
              )}>
                {whatIfScore.toFixed(0)}
                {!isBaseline && (
                  <span className="text-sm ml-1">
                    ({confidenceDelta > 0 ? "+" : ""}{confidenceDelta.toFixed(1)})
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Factor breakdown comparison */}
        {data && !isBaseline && (
          <div className="border-t border-border pt-4 space-y-2">
            <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground">
              Factor Impact
            </div>
            {Object.entries(FACTOR_LABELS).map(([key, label]) => {
              const baseline = data.baseline_factor_scores[key] ?? 0;
              const whatIf = data.factor_scores[key] ?? 0;
              const delta = data.factor_deltas[key] ?? 0;
              if (Math.abs(delta) < 0.5) return null;
              return (
                <div key={key} className="flex items-center justify-between text-2xs font-mono">
                  <span className="text-muted-foreground w-28">{label}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{baseline.toFixed(0)}</span>
                    <span className="text-muted-foreground">→</span>
                    <span className={delta > 0 ? "text-bull font-bold" : delta < 0 ? "text-bear font-bold" : ""}>
                      {whatIf.toFixed(0)}
                    </span>
                    <span className={cn("w-12 text-right", delta > 0 ? "text-bull" : "text-bear")}>
                      {delta > 0 ? "+" : ""}{delta.toFixed(1)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Adjusted P&L */}
        {data && !isBaseline && (data.adjusted_max_loss !== null || data.adjusted_max_gain !== null) && (
          <div className="border-t border-border pt-3 grid grid-cols-2 gap-3">
            {data.adjusted_max_loss !== null && (
              <div className="panel-inset p-2 text-center">
                <div className="text-2xs text-muted-foreground uppercase tracking-wide">Adj. Max Loss</div>
                <div className="text-sm font-mono font-bold text-bear">
                  ${Math.abs(data.adjusted_max_loss).toFixed(0)}
                </div>
              </div>
            )}
            {data.adjusted_max_gain !== null && (
              <div className="panel-inset p-2 text-center">
                <div className="text-2xs text-muted-foreground uppercase tracking-wide">Adj. Max Gain</div>
                <div className="text-sm font-mono font-bold text-bull">
                  ${data.adjusted_max_gain.toFixed(0)}
                </div>
              </div>
            )}
          </div>
        )}

        {isBaseline && (
          <p className="text-2xs font-mono text-muted-foreground/50 text-center">
            Adjust sliders above to stress-test this setup
          </p>
        )}
      </div>
    </div>
  );
}

function WhatIfSlider({
  label, value, min, max, step, format, onChange,
  positiveColor = "text-foreground",
  negativeColor = "text-foreground",
  showZeroLine = true,
  zeroLabel,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
  positiveColor?: string;
  negativeColor?: string;
  showZeroLine?: boolean;
  zeroLabel?: string;
}) {
  const isZero = value === 0;
  const isPositive = value > 0;
  const valueColor = showZeroLine
    ? (isZero ? "text-muted-foreground" : isPositive ? positiveColor : negativeColor)
    : "text-foreground";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-2xs font-bold uppercase tracking-widest text-muted-foreground">
          {label}
        </label>
        <span className={cn("text-sm font-mono font-bold tabular-nums", valueColor)}>
          {isZero && zeroLabel ? zeroLabel : format(value)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1.5 appearance-none bg-border rounded-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:w-3
          [&::-webkit-slider-thumb]:h-3
          [&::-webkit-slider-thumb]:bg-accent-electric
          [&::-webkit-slider-thumb]:border-2
          [&::-webkit-slider-thumb]:border-black
          [&::-webkit-slider-thumb]:cursor-pointer"
      />
      <div className="flex justify-between text-2xs font-mono text-muted-foreground/40">
        <span>{format(min)}</span>
        {showZeroLine && <span>0</span>}
        <span>{format(max)}</span>
      </div>
    </div>
  );
}
