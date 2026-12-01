"use client"

import * as React from "react"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"

interface Factor {
  id: string
  label: string
  description: string
  weight: number
}

const initialFactors: Factor[] = [
  { id: "iv_rank", label: "IV Rank Edge", description: "Prioritizes high relative implied volatility.", weight: 35 },
  { id: "technicals", label: "Technical Setup", description: "Trend alignment and support/resistance proximity.", weight: 25 },
  { id: "liquidity", label: "Liquidity", description: "Bid/ask spread tightness and open interest.", weight: 20 },
  { id: "earnings", label: "Earnings Safety", description: "Penalizes setups too close to binary events.", weight: 20 },
]

export function WeightAdjuster() {
  const [factors, setFactors] = React.useState<Factor[]>(initialFactors)

  const totalWeight = factors.reduce((sum, f) => sum + f.weight, 0)
  const isBalanced = totalWeight === 100

  const handleWeightChange = (id: string, newWeight: number) => {
    setFactors(prev => prev.map(f => f.id === id ? { ...f, weight: newWeight } : f))
  }

  const handleNormalize = () => {
    if (totalWeight === 0) return
    setFactors(prev => prev.map(f => ({
      ...f,
      weight: Math.round((f.weight / totalWeight) * 100)
    })))
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h3 className="text-lg font-semibold text-zinc-100">Algorithm Factor Weights</h3>
        <p className="text-sm text-zinc-500">Tune the multi-factor scoring engine to your preferences.</p>
      </div>

      <div className="space-y-8 bg-zinc-900/30 border border-zinc-800 rounded-lg p-6">
        {factors.map(factor => (
          <div key={factor.id} className="space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <label className="text-sm font-medium text-zinc-200">{factor.label}</label>
                <p className="text-xs text-zinc-500">{factor.description}</p>
              </div>
              <span className="font-mono text-sm font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                {factor.weight}%
              </span>
            </div>
            <Slider 
              value={[factor.weight]} 
              onValueChange={([v]) => handleWeightChange(factor.id, v)} 
              max={100} 
              step={1} 
            />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between p-4 bg-zinc-950 border border-zinc-800 rounded-lg">
        <div className="flex flex-col">
          <span className="text-xs text-zinc-500 uppercase tracking-wide font-semibold">Total Allocation</span>
          <span className={`text-xl font-mono font-bold ${isBalanced ? 'text-zinc-100' : 'text-rose-500'}`}>
            {totalWeight}%
          </span>
          {!isBalanced && (
            <span className="text-xs text-rose-400 mt-1">Weights must equal 100%</span>
          )}
        </div>
        
        <div className="flex gap-3">
          {!isBalanced && (
            <Button variant="outline" onClick={handleNormalize} className="bg-zinc-900">
              Auto-Balance
            </Button>
          )}
          <Button disabled={!isBalanced} className="bg-emerald-600 hover:bg-emerald-500 text-white">
            Save & Recalculate Feed
          </Button>
        </div>
      </div>
    </div>
  )
}
