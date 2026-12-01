"use client"

import * as React from "react"
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { format } from "date-fns"

const data = [
  { date: "2024-03-01", value: 25000 },
  { date: "2024-03-05", value: 25400 },
  { date: "2024-03-10", value: 25100 },
  { date: "2024-03-15", value: 26200 },
  { date: "2024-03-20", value: 25900 },
  { date: "2024-03-25", value: 27100 },
  { date: "2024-03-30", value: 28500 },
  { date: "2024-04-02", value: 29020 },
]

export function EquityCurveChart() {
  return (
    <div className="w-full h-full min-h-[300px] flex flex-col pt-4">
      <div className="mb-4">
        <h3 className="text-sm font-medium text-zinc-400">All Time Return</h3>
        <p className="text-2xl font-bold font-mono tracking-tight text-emerald-400">
          +$4,020 <span className="text-sm font-medium text-emerald-500/80 ml-1">(+16.08%)</span>
        </p>
      </div>
      
      <div className="flex-1 min-h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis 
              dataKey="date" 
              hide 
            />
            <YAxis 
              domain={['dataMin - 1000', 'dataMax + 1000']} 
              hide 
            />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  return (
                    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 shadow-xl">
                      <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                        {format(new Date(payload[0].payload.date), "MMM d, yyyy")}
                      </p>
                      <p className="font-mono text-sm font-bold text-emerald-400">
                        ${payload[0].value?.toLocaleString()}
                      </p>
                    </div>
                  )
                }
                return null
              }}
            />
            <Area
              type="stepAfter"
              dataKey="value"
              stroke="#10b981"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorValue)"
              activeDot={{ r: 4, fill: "#10b981", stroke: "#042f2e", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
