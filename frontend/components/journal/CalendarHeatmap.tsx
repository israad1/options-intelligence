"use client"

import * as React from "react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

// Mock 3 months of data
const generateMockData = () => {
  const data = []
  const start = new Date("2024-01-01")
  for (let i = 0; i < 90; i++) {
    const pnl = Math.random() > 0.3 ? (Math.random() * 800 - 300) : 0
    data.push({
      date: new Date(start.getTime() + i * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      pnl: Math.random() > 0.8 ? 0 : pnl, // some days no trades
    })
  }
  return data
}

const mockData = generateMockData()

export function CalendarHeatmap() {
  const getColor = (pnl: number) => {
    if (pnl === 0) return "bg-zinc-800"
    if (pnl > 300) return "bg-emerald-500"
    if (pnl > 0) return "bg-emerald-500/50"
    if (pnl < -300) return "bg-rose-500"
    return "bg-rose-500/50"
  }

  // Group into weeks for a github-style grid (simplified)
  const weeks = []
  for (let i = 0; i < mockData.length; i += 7) {
    weeks.push(mockData.slice(i, i + 7))
  }

  return (
    <div className="border border-zinc-800 rounded-lg p-4 bg-zinc-900/30">
      <h3 className="text-sm font-semibold text-zinc-100 mb-4">P&L Flow</h3>
      
      <TooltipProvider delayDuration={50}>
        <div className="flex gap-1 overflow-x-auto pb-2 custom-scrollbar">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1">
              {week.map(day => (
                <Tooltip key={day.date}>
                  <TooltipTrigger asChild>
                    <div 
                      className={`w-3 h-3 md:w-4 md:h-4 rounded-[2px] ${getColor(day.pnl)} hover:ring-2 hover:ring-zinc-400 cursor-default transition-all`}
                    />
                  </TooltipTrigger>
                  <TooltipContent className="text-xs font-mono">
                    <p className="text-zinc-400 mb-1">{day.date}</p>
                    <p className={day.pnl > 0 ? "text-emerald-400" : day.pnl < 0 ? "text-rose-400" : "text-zinc-500"}>
                      {day.pnl !== 0 ? `${day.pnl > 0 ? '+' : ''}$${day.pnl.toFixed(0)}` : 'No Trades'}
                    </p>
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
          ))}
        </div>
      </TooltipProvider>
      
      <div className="flex items-center gap-2 mt-4 text-[10px] text-zinc-500 uppercase font-semibold">
        <span>Less</span>
        <div className="w-3 h-3 rounded-[2px] bg-rose-500" />
        <div className="w-3 h-3 rounded-[2px] bg-rose-500/50" />
        <div className="w-3 h-3 rounded-[2px] bg-zinc-800" />
        <div className="w-3 h-3 rounded-[2px] bg-emerald-500/50" />
        <div className="w-3 h-3 rounded-[2px] bg-emerald-500" />
        <span>More</span>
      </div>
    </div>
  )
}
