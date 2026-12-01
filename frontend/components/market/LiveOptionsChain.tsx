"use client";

import { useMemo, useRef, useEffect, useState } from "react";
import { useMarketStream, OptionQuote, QuoteUpdateMap } from "@/lib/hooks/useMarketStream";
import { Zap, Activity, ShieldAlert } from "lucide-react";
import { formatPrice, cn } from "@/lib/utils";

/**
 * A specialized cell that flashes green or red when its value changes,
 * mimicking institutional trading screens.
 */
function FlashingCell({ 
  value, 
  prevValue, 
  format = "price", 
  className 
}: { 
  value: number; 
  prevValue?: number; 
  format?: "price" | "int" | "pct";
  className?: string;
}) {
  const [flash, setFlash] = useState<"up" | "down" | null>(null);
  const flashTimer = useRef<NodeJS.Timeout | null>(null);
  
  // Track previous to detect changes if not explicity provided
  const internalPrevRef = useRef<number>(value);
  const actualPrev = prevValue !== undefined ? prevValue : internalPrevRef.current;

  useEffect(() => {
    if (value !== actualPrev) {
      setFlash(value > actualPrev ? "up" : "down");
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(null), 400); // 400ms flash duration
      internalPrevRef.current = value;
    }
  }, [value, actualPrev]);

  const displayVal = format === "price" ? formatPrice(value) 
    : format === "int" ? Math.round(value).toString()
    : `${(value * 100).toFixed(1)}%`;

  return (
    <td 
      className={cn(
        "py-1.5 px-3 text-[11px] font-mono tabular-nums text-right transition-colors duration-300",
        flash === "up" ? "bg-green-100 text-green-800 font-bold" :
        flash === "down" ? "bg-red-100 text-red-800 font-bold" :
        "bg-transparent text-neutral-600",
        className
      )}
    >
      {displayVal}
    </td>
  );
}

export function LiveOptionsChain({ symbol }: { symbol: string }) {
  const { quotes, previousQuotes, isConnected } = useMarketStream(symbol);

  // Group quotes by strike to build the Call / Put layout
  const chainLayout = useMemo(() => {
    const strikesMap: Record<number, { call?: OptionQuote; put?: OptionQuote }> = {};
    
    for (const ctx of Object.values(quotes)) {
      if (!strikesMap[ctx.strike]) {
        strikesMap[ctx.strike] = {};
      }
      if (ctx.type === "call") {
        strikesMap[ctx.strike].call = ctx;
      } else {
        strikesMap[ctx.strike].put = ctx;
      }
    }
    
    // Convert to sorted array
    return Object.keys(strikesMap)
      .map(k => Number(k))
      .sort((a, b) => a - b)
      .map(strike => ({
        strike,
        call: strikesMap[strike].call,
        put: strikesMap[strike].put,
      }));
  }, [quotes]);

  if (!symbol) return null;

  return (
    <div className="panel bg-white overflow-hidden flex flex-col h-[500px]">
      <div className="flex items-center justify-between p-4 border-b border-black/[0.04]">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-neutral-400" />
          <h3 className="text-[13px] font-bold text-neutral-800 tracking-tight">Live Options Chain</h3>
          <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-widest bg-neutral-100 text-neutral-500">
            {symbol.toUpperCase()}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5">
            <div className={cn("w-2 h-2 rounded-full shadow-sm shadow-current", isConnected ? "bg-green-500 text-green-500 animate-pulse" : "bg-neutral-300 text-neutral-300")} />
            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
              {isConnected ? "WSS Connected" : "Connecting..."}
            </span>
          </div>
        </div>
      </div>

      {!chainLayout.length ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 bg-neutral-50/30">
          <Zap className="w-6 h-6 text-neutral-300 animate-pulse" />
          <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest">Awaiting Live Feed...</p>
        </div>
      ) : (
        <div className="flex-1 overflow-auto bg-[#F9FAFB]/50">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-white shadow-sm z-10">
              <tr>
                {/* Calls Header */}
                <th colSpan={4} className="py-2 px-3 text-center border-b-[2px] border-black/[0.08] bg-blue-50/50">
                  <span className="text-[10px] font-bold text-[#0071E3] uppercase tracking-widest">Calls</span>
                </th>
                {/* Strike Header */}
                <th rowSpan={2} className="py-2 px-3 text-center border-b border-l border-r border-black/[0.08] w-20 align-bottom bg-neutral-100/50 backdrop-blur-sm z-20">
                  <span className="text-[10px] font-bold text-neutral-600 uppercase tracking-widest block mb-1">Strike</span>
                </th>
                {/* Puts Header */}
                <th colSpan={4} className="py-2 px-3 text-center border-b-[2px] border-black/[0.08] bg-purple-50/50">
                  <span className="text-[10px] font-bold text-purple-600 uppercase tracking-widest">Puts</span>
                </th>
              </tr>
              <tr className="border-b border-black/[0.08]">
                {/* Calls Subheader */}
                <th className="py-1 px-3 text-[9px] font-bold uppercase tracking-widest text-neutral-500 text-right bg-white">IV</th>
                <th className="py-1 px-3 text-[9px] font-bold uppercase tracking-widest text-neutral-500 text-right bg-white">Vol</th>
                <th className="py-1 px-3 text-[9px] font-bold uppercase tracking-widest text-neutral-500 text-right bg-white">Bid</th>
                <th className="py-1 px-3 text-[9px] font-bold uppercase tracking-widest text-neutral-500 text-right bg-white">Ask</th>
                
                {/* Puts Subheader */}
                <th className="py-1 px-3 text-[9px] font-bold uppercase tracking-widest text-neutral-500 text-right bg-white">Bid</th>
                <th className="py-1 px-3 text-[9px] font-bold uppercase tracking-widest text-neutral-500 text-right bg-white">Ask</th>
                <th className="py-1 px-3 text-[9px] font-bold uppercase tracking-widest text-neutral-500 text-right bg-white">Vol</th>
                <th className="py-1 px-3 text-[9px] font-bold uppercase tracking-widest text-neutral-500 text-right bg-white">IV</th>
              </tr>
            </thead>
            <tbody>
              {chainLayout.map((row) => (
                <tr key={row.strike} className="border-b border-black/[0.04] hover:bg-black/[0.02]">
                  {/* CALLS */}
                  {row.call ? (
                    <>
                      <FlashingCell value={row.call.iv} prevValue={previousQuotes[row.call.contract]?.iv} format="pct" />
                      <FlashingCell value={row.call.vol} prevValue={previousQuotes[row.call.contract]?.vol} format="int" />
                      <FlashingCell value={row.call.bid} prevValue={previousQuotes[row.call.contract]?.bid} className="font-semibold text-neutral-800" />
                      <FlashingCell value={row.call.ask} prevValue={previousQuotes[row.call.contract]?.ask} className="font-semibold text-neutral-800 border-r border-black/[0.04]" />
                    </>
                  ) : (
                    <td colSpan={4} className="border-r border-black/[0.04]"></td>
                  )}

                  {/* STRIKE */}
                  <td className="py-1.5 px-3 text-[12px] font-bold font-mono text-center bg-neutral-100/50 border-r border-black/[0.04] text-neutral-800">
                    {row.strike.toFixed(1)}
                  </td>

                  {/* PUTS */}
                  {row.put ? (
                    <>
                      <FlashingCell value={row.put.bid} prevValue={previousQuotes[row.put.contract]?.bid} className="font-semibold text-neutral-800" />
                      <FlashingCell value={row.put.ask} prevValue={previousQuotes[row.put.contract]?.ask} className="font-semibold text-neutral-800" />
                      <FlashingCell value={row.put.vol} prevValue={previousQuotes[row.put.contract]?.vol} format="int" />
                      <FlashingCell value={row.put.iv} prevValue={previousQuotes[row.put.contract]?.iv} format="pct" />
                    </>
                  ) : (
                    <td colSpan={4}></td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="bg-neutral-50 p-3 border-t border-black/[0.04] flex items-start gap-2">
        <ShieldAlert className="w-3.5 h-3.5 text-neutral-400 mt-0.5 shrink-0" />
        <p className="text-[9px] uppercase tracking-widest font-semibold text-neutral-400 leading-relaxed">
          Quotes are actively streaming via local WebSocket broadcast. Simulates NBBO multi-exchange consolidated tape execution flow.
        </p>
      </div>
    </div>
  );
}
