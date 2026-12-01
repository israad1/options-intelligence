"use client";

import { cn } from "@/lib/utils";
import { useEffect, useRef } from "react";

interface ScoreRingProps {
  score: number;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  label?: string;
  sublabel?: string;
  className?: string;
  /** Show animated glow based on score tier */
  glow?: boolean;
  /** Compact text-only mode with score color */
  variant?: "ring" | "pill" | "number";
  /** Custom score overlay (from re-scoring) */
  customScore?: number;
}

const SIZES = {
  xs: { outer: 28, stroke: 2.5, fontSize: "text-2xs", sub: "text-[8px]" },
  sm: { outer: 38, stroke: 3,   fontSize: "text-2xs", sub: "text-[8px]" },
  md: { outer: 52, stroke: 4,   fontSize: "text-xs",  sub: "text-2xs"   },
  lg: { outer: 68, stroke: 5,   fontSize: "text-sm",  sub: "text-2xs"   },
  xl: { outer: 88, stroke: 6,   fontSize: "text-lg",  sub: "text-xs"    },
};

function scoreColor(score: number) {
  if (score >= 72) return "hsl(140 60% 32%)";  // green — readable on white
  if (score >= 50) return "hsl(38 90% 42%)";   // amber — readable on white
  return "hsl(5 80% 48%)";                      // red   — readable on white
}

function scoreTier(score: number): "high" | "medium" | "low" {
  if (score >= 72) return "high";
  if (score >= 50) return "medium";
  return "low";
}

function glowClass(score: number) {
  const tier = scoreTier(score);
  if (tier === "high")   return "animate-score-high score-glow-high";
  if (tier === "medium") return "animate-score-medium score-glow-medium";
  return "score-glow-low";
}

/** Pill variant — compact colored badge */
function ScorePill({ score, className }: { score: number; className?: string }) {
  const color = scoreColor(score);
  const tier = scoreTier(score);
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 text-2xs font-bold font-mono tabular-nums border",
        tier === "high"   && "border-bull/30 bg-bull/8 text-bull",
        tier === "medium" && "border-neutral/30 bg-neutral/8 text-neutral",
        tier === "low"    && "border-bear/30 bg-bear/8 text-bear",
        className
      )}
    >
      {Math.round(score)}
    </span>
  );
}

/** Number-only variant with color + subtle glow */
function ScoreNumber({
  score,
  className,
  size = "md",
}: {
  score: number;
  className?: string;
  size?: keyof typeof SIZES;
}) {
  const color = scoreColor(score);
  const { fontSize } = SIZES[size];
  return (
    <span
      className={cn("font-bold font-mono tabular-nums leading-none", fontSize, className)}
      style={{
        color,
        textShadow: `0 0 10px ${color}55`,
      }}
    >
      {Math.round(score)}
    </span>
  );
}

export function ScoreRing({
  score,
  size = "md",
  label,
  sublabel,
  className,
  glow = false,
  variant = "ring",
  customScore,
}: ScoreRingProps) {
  const prevScoreRef = useRef(score);
  const numberRef = useRef<HTMLSpanElement>(null);

  // Flash animation when score changes
  useEffect(() => {
    if (prevScoreRef.current !== score && numberRef.current) {
      numberRef.current.classList.remove("score-flash");
      void numberRef.current.offsetWidth; // reflow
      numberRef.current.classList.add("score-flash");
    }
    prevScoreRef.current = score;
  }, [score]);

  if (variant === "pill") return <ScorePill score={score} className={className} />;
  if (variant === "number") return <ScoreNumber score={score} className={className} size={size} />;

  const { outer, stroke, fontSize, sub } = SIZES[size];
  const radius = (outer - stroke * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = scoreColor(score);

  // Custom score overlay arc
  const customOffset = customScore !== undefined
    ? circumference - (customScore / 100) * circumference
    : null;

  // Track fill for score tier visual depth
  const trackOpacity = scoreTier(score) === "high" ? "0.15" : "0.10";

  return (
    <div
      className={cn(
        "relative flex items-center justify-center",
        glow && glowClass(score),
        className
      )}
      style={{ width: outer, height: outer }}
    >
      <svg width={outer} height={outer} className="-rotate-90" aria-hidden>
        {/* Background track with subtle fill */}
        <circle
          cx={outer / 2} cy={outer / 2} r={radius}
          strokeWidth={stroke} fill="none"
          stroke={color}
          opacity={trackOpacity}
        />
        {/* Main progress arc */}
        <circle
          cx={outer / 2} cy={outer / 2} r={radius}
          strokeWidth={stroke} fill="none"
          stroke={color}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="butt"
          style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
        {/* Custom score overlay arc (dashed, electric cyan) */}
        {customOffset !== null && (
          <circle
            cx={outer / 2} cy={outer / 2} r={radius - stroke - 1}
            strokeWidth={Math.max(1.5, stroke - 2)} fill="none"
            stroke="hsl(211 100% 44%)"
            strokeDasharray={`${circumference * 0.85} ${circumference * 0.15}`}
            strokeDashoffset={customOffset}
            strokeLinecap="butt"
            opacity={0.7}
            style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1)" }}
          />
        )}
      </svg>

      {/* Center content */}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          ref={numberRef}
          className={cn("font-bold font-mono tabular-nums leading-none", fontSize)}
          style={{ color }}
        >
          {Math.round(score)}
        </span>
        {customScore !== undefined && size !== "xs" && size !== "sm" && (
          <span className="text-[8px] font-mono text-accent-electric leading-none mt-0.5">
            {customScore > score ? "+" : ""}{Math.round(customScore - score)}
          </span>
        )}
        {label && (
          <span className={cn("text-muted-foreground uppercase tracking-wide leading-none mt-0.5", sub)}>
            {label}
          </span>
        )}
        {sublabel && !label && (
          <span className={cn("text-muted-foreground/60 uppercase tracking-wide leading-none mt-0.5", sub)}>
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

/** Hexagonal constellation chart of all 6 factor scores */
interface FactorConstellationProps {
  factors: Record<string, number>;
  size?: number;
  className?: string;
}

const FACTOR_ORDER = [
  { key: "iv_score",                label: "IV",   angle: -90 },
  { key: "hv_iv_score",             label: "HV",   angle: -30 },
  { key: "technical_score",         label: "Tech", angle: 30  },
  { key: "liquidity_score",         label: "Liq",  angle: 90  },
  { key: "event_risk_score",        label: "Evt",  angle: 150 },
  { key: "portfolio_conflict_score",label: "Fit",  angle: 210 },
];

export function FactorConstellation({ factors, size = 120, className }: FactorConstellationProps) {
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.38;

  const getPoint = (angle: number, r: number) => {
    const rad = (angle * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  // Build polygon points from factor scores
  const polygonPoints = FACTOR_ORDER.map(({ key, angle }) => {
    const score = factors[key] ?? 0;
    const r = (score / 100) * maxR;
    const { x, y } = getPoint(angle, r);
    return `${x},${y}`;
  }).join(" ");

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={className}
    >
      {/* Grid rings */}
      {[25, 50, 75, 100].map((pct) => {
        const r = (pct / 100) * maxR;
        const gridPoints = FACTOR_ORDER.map(({ angle }) => {
          const { x, y } = getPoint(angle, r);
          return `${x},${y}`;
        }).join(" ");
        return (
          <polygon
            key={pct}
            points={gridPoints}
            fill="none"
            stroke="rgba(0,0,0,0.10)"
            strokeWidth={pct === 50 ? 0.75 : 0.5}
          />
        );
      })}

      {/* Axis lines */}
      {FACTOR_ORDER.map(({ key, angle }) => {
        const outer = getPoint(angle, maxR);
        return (
          <line
            key={key}
            x1={cx} y1={cy}
            x2={outer.x} y2={outer.y}
            stroke="rgba(0,0,0,0.08)"
            strokeWidth={0.5}
          />
        );
      })}

      {/* Data polygon — Apple blue */}
      <polygon
        points={polygonPoints}
        fill="rgba(0,113,227,0.10)"
        stroke="hsl(211 100% 44%)"
        strokeWidth={1.5}
      />

      {/* Factor dots */}
      {FACTOR_ORDER.map(({ key, angle, label }) => {
        const score = factors[key] ?? 0;
        const r = (score / 100) * maxR;
        const { x, y } = getPoint(angle, r);
        const labelPt = getPoint(angle, maxR + 10);
        return (
          <g key={key}>
            <circle cx={x} cy={y} r={2.5} fill="hsl(211 100% 44%)" />
            <text
              x={labelPt.x}
              y={labelPt.y + 3}
              textAnchor="middle"
              fill="hsl(0 0% 45%)"
              fontSize={7}
              fontFamily="system-ui, sans-serif"
              fontWeight="500"
            >
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
