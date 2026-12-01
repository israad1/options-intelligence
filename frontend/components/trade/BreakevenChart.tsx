"use client"

import * as React from "react"
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"

// Mock data for a Bull Put Spread where underlying is at $155
// Short 150 Put, Long 145 Put. Credit received: $1.50
// Max Profit: $150
// Max Loss: $350
// Breakeven: $148.50
const payoffData = [
  { price: 140, pnl: -350 },
  { price: 144, pnl: -350 },
  { price: 145, pnl: -350 },
  { price: 148.5, pnl: 0 },
  { price: 150, pnl: 150 },
  { price: 155, pnl: 150 }, // Current price
  { price: 160, pnl: 150 },
]

export function BreakevenChart({ currentPrice = 155 }) {
  // Gradient to make >0 green and <0 red
  // We need to calculate offset based on min/max to perfectly split the gradient at 0
  const dataMax = 150
  const dataMin = -350
  
  const gradientOffset = () => {
    if (dataMax <= 0) return 0
    if (dataMin >= 0) return 1
    return dataMax / (dataMax - dataMin)
  }

  const off = gradientOffset()

  return (
    <div className="w-full space-y-4">
      <div className="flex justify-between items-baseline mb-2">
        <h3 className="text-sm font-medium text-zinc-100">Payoff Profile</h3>
        <div className="flex gap-4 text-xs font-mono">
          <span className="text-rose-400">Max Loss: -$350</span>
          <span className="text-emerald-400">Max Profit: +$150</span>
        </div>
      </div>
      
      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={payoffData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="splitColor" x1="0" y1="0" x2="0" y2="1">
                <stop offset={off} stopColor="#10b981" stopOpacity={0.8} />
                <stop offset={off} stopColor="#f43f5e" stopOpacity={0.8} />
              </linearGradient>
            </defs>
            <XAxis 
              dataKey="price" 
              type="number" 
              domain={['dataMin', 'dataMax']} 
              tickCount={5}
              stroke="#52525b"
              tick={{ fill: '#a1a1aa', fontSize: 12, fontFamily: 'monospace' }} 
              tickFormatter={(val) => `$${val}`}
            />
            <YAxis 
              stroke="#52525b"
              tick={{ fill: '#a1a1aa', fontSize: 12, fontFamily: 'monospace' }}
              tickFormatter={(val) => `$${val}`}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload
                  return (
                    <div className="rounded border border-zinc-800 bg-zinc-900 p-2 shadow-xl font-mono text-sm">
                      <p className="text-zinc-400 mb-1">Underlying: <span className="text-zinc-100">${data.price.toFixed(2)}</span></p>
                      <p className={data.pnl >= 0 ? "text-emerald-400" : "text-rose-400"}>
                        Estimated P&L: {data.pnl >= 0 ? '+' : ''}${data.pnl.toFixed(2)}
                      </p>
                    </div>
                  )
                }
                return null
              }}
            />
            <ReferenceLine y={0} stroke="#52525b" strokeDasharray="3 3" />
            <ReferenceLine x={currentPrice} stroke="#3b82f6" label={{ position: 'top', value: 'Current', fill: '#60a5fa', fontSize: 10 }} />
            
            <Area
              type="linear"
              dataKey="pnl"
              stroke="#00000000"
              fill="url(#splitColor)"
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="flex justify-between text-xs text-zinc-500">
        <span>Assumes hold to expiration.</span>
        <span>Breakeven: <strong className="text-zinc-300">$148.50</strong></span>
      </div>
    </div>
  )
}
