import * as React from "react"
import { History, ArrowUpRight, ArrowDownRight } from "lucide-react"

const similarTrades = [
  { id: "log_1", date: "2023-11-04", symbol: "NVDA", pnl: 450, similarity: "88%", match: "High IV Crush, Support Test" },
  { id: "log_2", date: "2023-08-12", symbol: "AMD", pnl: -120, similarity: "82%", match: "Earnings Volatility, Semi Sector" },
  { id: "log_3", date: "2023-05-22", symbol: "AAPL", pnl: 310, similarity: "79%", match: "Put Spread, Tech Mega-cap" },
]

export function SimilarPastTrades() {
  if (!similarTrades.length) return null

  return (
    <div className="border border-zinc-800 rounded-lg bg-zinc-900/30 overflow-hidden">
      <div className="p-4 border-b border-zinc-800 bg-zinc-900/50 flex items-center gap-2">
        <History className="h-4 w-4 text-zinc-400" />
        <h3 className="text-sm font-semibold text-zinc-100">Journal Intelligence Overview</h3>
      </div>
      
      <div className="p-4">
        <p className="text-xs text-zinc-400 mb-4">
          You have taken setups structurally similar to this <strong className="text-zinc-200">3 times</strong> in the past year.
        </p>

        <div className="space-y-2">
          {similarTrades.map(trade => (
            <div key={trade.id} className="flex items-center justify-between p-3 rounded bg-zinc-950/50 border border-zinc-800/60 hover:bg-zinc-800/50 transition-colors cursor-pointer group">
              <div className="flex flex-col">
                <span className="text-xs text-zinc-500 mb-0.5">{new Date(trade.date).toLocaleDateString()}</span>
                <span className="text-sm font-mono font-bold text-zinc-300">{trade.symbol}</span>
                <span className="text-[10px] text-zinc-500 mt-1">{trade.match}</span>
              </div>
              
              <div className="flex flex-col items-end">
                <span className="text-xs font-semibold text-zinc-400 mb-1">
                  Match: <span className="text-blue-400">{trade.similarity}</span>
                </span>
                <span className={`flex items-center font-mono text-sm font-bold ${trade.pnl > 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {trade.pnl > 0 ? <ArrowUpRight className="h-3 w-3 mr-1" /> : <ArrowDownRight className="h-3 w-3 mr-1" />}
                  ${Math.abs(trade.pnl)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
