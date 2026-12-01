import * as React from "react"
import { ArrowUpRight } from "lucide-react"

// Simplified interface for the component
interface Opportunity {
  id: string
  symbol: string
  strategy: string
  score: number
  theme: string
  rationale: string
}

const mockOpps: Opportunity[] = [
  { id: "1", symbol: "NVDA", strategy: "Bull Put Spread", score: 94, theme: "High IV Crush Play", rationale: "Earnings volatility premium is 40% higher than historical realized. Structuring below support." },
  { id: "2", symbol: "AAPL", strategy: "Iron Condor", score: 88, theme: "Range-Bound Consolidation", rationale: "Stuck in 170-175 channel post-earnings. IV rank supports neutral premium collection." },
  { id: "3", symbol: "AMD", strategy: "Long Call", score: 85, theme: "Technical Breakout", rationale: "Breaking multi-month trendline on high relative volume. Upward momentum detected." },
]

export function TopOpportunities() {
  return (
    <div className="space-y-4 mb-8">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight text-zinc-100">Today's Prime Setups</h2>
        <span className="text-xs text-zinc-500">Updated 10m ago</span>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {mockOpps.map((opp) => (
          <div 
            key={opp.id} 
            className="group relative flex flex-col justify-between p-4 rounded-xl border border-zinc-800 bg-zinc-900/40 hover:bg-zinc-800/60 transition-all hover:-translate-y-1 hover:shadow-lg cursor-pointer"
          >
            <div>
              <div className="flex justify-between items-start mb-2">
                <span className="inline-flex items-center rounded-sm bg-blue-500/10 px-2 py-0.5 text-xs font-medium text-blue-400 ring-1 ring-inset ring-blue-500/20">
                  {opp.theme}
                </span>
                <span className={`font-mono text-sm font-bold ${opp.score >= 90 ? 'text-emerald-400' : 'text-emerald-500/80'}`}>
                  {opp.score}
                </span>
              </div>
              <h3 className="text-xl font-bold tracking-tight text-zinc-100 mb-1">
                {opp.symbol} <span className="text-sm font-normal text-zinc-400 ml-1">{opp.strategy}</span>
              </h3>
              <p className="text-xs text-zinc-400 line-clamp-3 leading-relaxed mt-2">
                <span className="font-semibold text-zinc-300">Why this matters: </span>
                {opp.rationale}
              </p>
            </div>
            
            <div className="mt-4 pt-3 border-t border-zinc-800/50 flex justify-between items-center opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="text-xs text-zinc-500 font-medium">Analyze Trade</span>
              <ArrowUpRight className="h-4 w-4 text-emerald-500" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
