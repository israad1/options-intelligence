"use client";
/**
 * Price Target Sparkline.
 * Shows a mini line chart with current price, target, and invalidation level.
 * Pure client-side rendering using SVG.
 */
import { useMemo } from "react";
import { cn, formatPrice } from "@/lib/utils";

interface PriceTargetSparklineProps {
  currentPrice: number;
  targetPrice: number | null;
  invalidationPrice: number | null;
  direction: "bullish" | "bearish" | "neutral";
  symbol: string;
  expectedMovePct: number | null;
}

export function PriceTargetSparkline({
  currentPrice,
  targetPrice,
  invalidationPrice,
  direction,
  symbol,
  expectedMovePct,
}: PriceTargetSparklineProps) {
  const { pricesToY, svgWidth, svgHeight } = useMemo(() => {
    const prices = [currentPrice];
    if (targetPrice) prices.push(targetPrice);
    if (invalidationPrice) prices.push(invalidationPrice);
    // Add 20% padding
    const rawMin = Math.min(...prices);
    const rawMax = Math.max(...prices);
    const padding = (rawMax - rawMin) * 0.2 || currentPrice * 0.05;
    const pMin = rawMin - padding;
    const pMax = rawMax + padding;
    const w = 280;
    const h = 80;
    const pricesToY = (price: number) =>
      h - ((price - pMin) / (pMax - pMin)) * h;
    return { priceMin: pMin, priceMax: pMax, pricesToY, svgWidth: w, svgHeight: h };
  }, [currentPrice, targetPrice, invalidationPrice]);

  const currentY = pricesToY(currentPrice);
  const targetY = targetPrice !== null ? pricesToY(targetPrice) : null;
  const invalidY = invalidationPrice !== null ? pricesToY(invalidationPrice) : null;

  // Expected move cone
  const expectedUp = expectedMovePct ? currentPrice * (1 + expectedMovePct / 100) : null;
  const expectedDown = expectedMovePct ? currentPrice * (1 - expectedMovePct / 100) : null;
  const expectedUpY = expectedUp ? pricesToY(expectedUp) : null;
  const expectedDownY = expectedDown ? pricesToY(expectedDown) : null;

  const directionColor = direction === "bullish" ? "#22c55e" : direction === "bearish" ? "#ef4444" : "#94a3b8";

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="section-label">Price Targets</span>
        <span className="text-2xs font-mono text-muted-foreground">{symbol}</span>
      </div>
      <div className="p-4 space-y-3">
        {/* SVG sparkline */}
        <div className="border border-border bg-surface/50">
          <svg
            width={svgWidth}
            height={svgHeight}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full"
            style={{ height: "80px" }}
          >
            {/* Expected move cone */}
            {expectedUpY !== null && expectedDownY !== null && (
              <rect
                x={svgWidth * 0.35}
                y={expectedUpY}
                width={svgWidth * 0.65}
                height={expectedDownY - expectedUpY}
                fill={directionColor}
                fillOpacity={0.06}
              />
            )}

            {/* Target price line */}
            {targetY !== null && targetPrice !== null && (
              <>
                <line
                  x1={0} y1={targetY} x2={svgWidth} y2={targetY}
                  stroke="#22c55e" strokeWidth={1} strokeDasharray="4 3" opacity={0.7}
                />
                <text x={svgWidth - 2} y={targetY - 3} textAnchor="end"
                  fill="#22c55e" fontSize={8} fontFamily="monospace">
                  T: {formatPrice(targetPrice)}
                </text>
              </>
            )}

            {/* Invalidation price line */}
            {invalidY !== null && invalidationPrice !== null && (
              <>
                <line
                  x1={0} y1={invalidY} x2={svgWidth} y2={invalidY}
                  stroke="#ef4444" strokeWidth={1} strokeDasharray="4 3" opacity={0.7}
                />
                <text x={svgWidth - 2} y={invalidY + 10} textAnchor="end"
                  fill="#ef4444" fontSize={8} fontFamily="monospace">
                  Stop: {formatPrice(invalidationPrice)}
                </text>
              </>
            )}

            {/* Current price line (solid) */}
            <line
              x1={0} y1={currentY} x2={svgWidth * 0.45} y2={currentY}
              stroke={directionColor} strokeWidth={1.5} opacity={0.9}
            />
            {/* Arrow indicating direction */}
            {direction !== "neutral" && targetY !== null && (
              <line
                x1={svgWidth * 0.45} y1={currentY}
                x2={svgWidth * 0.75} y2={targetY}
                stroke={directionColor} strokeWidth={1.5} strokeDasharray="3 2" opacity={0.6}
              />
            )}
            {/* Current price dot */}
            <circle cx={svgWidth * 0.45} cy={currentY} r={3} fill={directionColor} />
            <text x={svgWidth * 0.45 + 4} y={currentY + 4} fill={directionColor}
              fontSize={8} fontFamily="monospace">
              {formatPrice(currentPrice)}
            </text>
          </svg>
        </div>

        {/* Price level legend */}
        <div className="grid grid-cols-3 gap-2">
          <PriceLevelCard
            label="Current"
            price={currentPrice}
            color="text-foreground"
          />
          {targetPrice !== null && (
            <PriceLevelCard
              label="Target"
              price={targetPrice}
              change={((targetPrice - currentPrice) / currentPrice) * 100}
              color="text-bull"
            />
          )}
          {invalidationPrice !== null && (
            <PriceLevelCard
              label="Invalidation"
              price={invalidationPrice}
              change={((invalidationPrice - currentPrice) / currentPrice) * 100}
              color="text-bear"
            />
          )}
        </div>

        {expectedMovePct && (
          <p className="text-2xs font-mono text-muted-foreground text-center">
            Expected move ±{Math.abs(expectedMovePct).toFixed(1)}% over life of trade
          </p>
        )}
      </div>
    </div>
  );
}

function PriceLevelCard({
  label, price, change, color,
}: {
  label: string;
  price: number;
  change?: number;
  color: string;
}) {
  return (
    <div className="panel-inset p-2 text-center">
      <div className="text-2xs font-bold uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className={cn("text-sm font-mono font-bold", color)}>{formatPrice(price)}</div>
      {change !== undefined && (
        <div className={cn("text-2xs font-mono", change > 0 ? "text-bull" : "text-bear")}>
          {change > 0 ? "+" : ""}{change.toFixed(1)}%
        </div>
      )}
    </div>
  );
}
