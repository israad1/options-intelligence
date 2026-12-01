"use client"

import * as React from "react"

const expiries = [
  { date: "2024-04-05", positions: 1, urgency: "critical" },
  { date: "2024-04-12", positions: 3, urgency: "warning" },
  { date: "2024-04-19", positions: 5, urgency: "normal" },
  { date: "2024-05-17", positions: 2, urgency: "normal" },
]

export function ExpiryCalendar() {
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-medium text-zinc-100">Upcoming Expirations</h3>
      </div>
      
      <div className="flex gap-2 w-full overflow-x-auto pb-2 custom-scrollbar">
        {expiries.map((exp) => (
          <div 
            key={exp.date} 
            className={`flex-none w-24 p-3 rounded-lg border flex flex-col items-center text-center transition-all cursor-default
              ${exp.urgency === 'critical' ? 'bg-rose-500/10 border-rose-500/30' : 
                exp.urgency === 'warning' ? 'bg-amber-500/10 border-amber-500/30' : 
                'bg-zinc-900 border-zinc-800'}`}
          >
            <span className={`text-[10px] uppercase font-bold tracking-wider mb-1
              ${exp.urgency === 'critical' ? 'text-rose-400' : 
                exp.urgency === 'warning' ? 'text-amber-400' : 
                'text-zinc-500'}`}
            >
              {new Date(exp.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric'})}
            </span>
            <span className={`text-xl font-bold font-mono tracking-tighter
              ${exp.urgency === 'critical' ? 'text-rose-300' : 
                exp.urgency === 'warning' ? 'text-amber-300' : 
                'text-zinc-300'}`}
            >
              {exp.positions}
            </span>
            <span className="text-[10px] text-zinc-500 font-medium">POSITIONS</span>
          </div>
        ))}
      </div>
    </div>
  )
}
