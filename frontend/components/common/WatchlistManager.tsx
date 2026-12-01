"use client"

import * as React from "react"
import { Trash2, Plus, Search } from "lucide-react"
import { Button } from "@/components/ui/button"

export function WatchlistManager() {
  const [symbols, setSymbols] = React.useState(["AAPL", "NVDA", "SPY", "QQQ"])
  const [newSymbol, setNewSymbol] = React.useState("")

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (newSymbol && !symbols.includes(newSymbol.toUpperCase())) {
      setSymbols([...symbols, newSymbol.toUpperCase()])
      setNewSymbol("")
    }
  }

  const handleRemove = (sym: string) => {
    setSymbols(symbols.filter(s => s !== sym))
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-end mb-4">
        <div>
          <h3 className="text-lg font-semibold text-zinc-100">Global Watchlist</h3>
          <p className="text-sm text-zinc-500">Symbols prioritized in opportunity scanning and alerts.</p>
        </div>
        <span className="text-xs font-mono text-zinc-500 bg-zinc-900 border border-zinc-800 px-2 py-1 rounded">
          {symbols.length} / 50 limit
        </span>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input 
            type="text" 
            placeholder="Add ticker symbol (e.g. MSFT)..." 
            className="w-full bg-zinc-950 border border-zinc-800 rounded-md py-2 pl-9 pr-4 text-sm text-zinc-100 uppercase placeholder:normal-case placeholder:text-zinc-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            value={newSymbol}
            onChange={(e) => setNewSymbol(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={!newSymbol} className="bg-zinc-800 text-zinc-100 hover:bg-zinc-700">
          <Plus className="h-4 w-4 mr-2" />
          Add
        </Button>
      </form>

      <div className="border border-zinc-800 rounded-lg overflow-hidden bg-zinc-900/50">
        <table className="w-full text-sm text-left">
          <thead className="bg-zinc-900 border-b border-zinc-800 text-xs uppercase text-zinc-500 font-semibold">
            <tr>
              <th className="px-4 py-3">Symbol</th>
              <th className="px-4 py-3">Scan Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/50">
            {symbols.map(sym => (
              <tr key={sym} className="hover:bg-zinc-800/50 transition-colors">
                <td className="px-4 py-3 font-mono font-bold text-zinc-100">{sym}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center text-[10px] font-medium tracking-wide uppercase text-blue-400 bg-blue-400/10 px-2 py-0.5 rounded-full">
                    Active
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                    onClick={() => handleRemove(sym)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
