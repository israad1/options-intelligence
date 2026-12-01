"use client"

import * as React from "react"
import { ShieldAlert, ArrowRight } from "lucide-react"

const hedgeData = [
  { id: "1", target: "SPY", strategy: "Bear Put Spread", riskReversal: "-200 Delta", cost: "$145.00" },
  { id: "2", target: "VIX", strategy: "Long Call", riskReversal: "Tail Risk Proxy", cost: "$85.00" }
]

export function HedgeRecommendations({ portfolioDelta = 250 }) {
  if (portfolioDelta > -100 && portfolioDelta < 100) {
    return null // Neutral portfolio
  }

  return (
    <div className="border border-blue-900/30 rounded-lg bg-blue-950/10 p-4">
      <div className="flex items-center gap-2 mb-3">
        <ShieldAlert className="h-4 w-4 text-blue-400" />
        <h3 className="text-sm font-semibold text-blue-100">Risk Mitigation Identified</h3>
      </div>
      
      <p className="text-xs text-blue-300/70 mb-4">
        Your portfolio is heavily skewed (Delta: {portfolioDelta > 0 ? '+' : ''}{portfolioDelta}). Consider these structures to neutralize directional exposure.
      </p>

      <div className="space-y-2">
        {hedgeData.map(hedge => (
          <div key={hedge.id} className="flex items-center justify-between p-3 rounded-md bg-blue-950/30 border border-blue-900/40 hover:bg-blue-900/40 transition-colors group cursor-pointer">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold font-mono text-sm text-blue-200">{hedge.target}</span>
                <span className="text-xs text-blue-400">{hedge.strategy}</span>
              </div>
              <span className="text-[10px] uppercase text-blue-500 font-semibold">{hedge.riskReversal}</span>
            </div>
            
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-zinc-400">Est. Cost: {hedge.cost}</span>
              <ArrowRight className="h-4 w-4 text-blue-600 group-hover:text-blue-400 transition-colors" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
