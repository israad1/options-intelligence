"use client"

import * as React from "react"
import { Switch } from "@/components/ui/switch"

const STRATEGIES = [
  { id: "bull_put_spread", name: "Bull Put Spread", type: "bullish" },
  { id: "bear_call_spread", name: "Bear Call Spread", type: "bearish" },
  { id: "iron_condor", name: "Iron Condor", type: "neutral" },
  { id: "straddle", name: "Straddle", type: "volatility" },
]

export function StrategyEnablePrefs() {
  // In a real app this would use a Zustand store or API mutation
  const [enabled, setEnabled] = React.useState<Record<string, boolean>>({
    bull_put_spread: true,
    bear_call_spread: true,
    iron_condor: false,
    straddle: false,
  })

  const toggle = (id: string) => {
    setEnabled(prev => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="space-y-4">
      <div className="border border-zinc-800 rounded-lg bg-zinc-900/50 p-4">
        <h3 className="text-sm font-medium text-zinc-100 mb-1">Feed Strategy Inclusion</h3>
        <p className="text-xs text-zinc-500 mb-4">
          Enable or disable specific strategies in your primary discovery feed.
        </p>

        <div className="space-y-3">
          {STRATEGIES.map(strategy => (
            <div key={strategy.id} className="flex items-center justify-between py-2 border-t border-zinc-800/50 first:border-0">
              <div className="flex flex-col">
                <span className="text-sm text-zinc-300 font-medium">{strategy.name}</span>
                <span className="text-xs text-zinc-500 capitalize">{strategy.type}</span>
              </div>
              <Switch 
                checked={enabled[strategy.id]} 
                onCheckedChange={() => toggle(strategy.id)} 
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
