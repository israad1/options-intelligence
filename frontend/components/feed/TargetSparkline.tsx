"use client"

import * as React from "react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

interface Target {
  price: number
  label: string
}

interface TargetSparklineProps {
  currentPrice: number
  history: number[]
  targets: Target[]
}

export function TargetSparkline({ currentPrice, history, targets }: TargetSparklineProps) {
  if (!history || history.length === 0) return null

  const min = Math.min(...history, currentPrice, ...targets.map(t => t.price))
  const max = Math.max(...history, currentPrice, ...targets.map(t => t.price))
  
  // Padding for visual clarity
  const range = max - min
  const paddedMin = min - range * 0.1
  const paddedMax = max + range * 0.1
  
  // Coordinate mappers
  const width = 100
  const height = 40
  const getY = (val: number) => height - ((val - paddedMin) / (paddedMax - paddedMin)) * height
  const getX = (index: number) => (index / (history.length - 1)) * width

  // Build SVG path
  const pathD = history.map((val, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(val)}`).join(" ")
  const isUp = history[history.length - 1] >= history[0]

  return (
    <TooltipProvider delayDuration={100}>
      <div className="w-[100px] h-[40px] relative">
        <svg width="100" height="40" viewBox={`0 0 ${width} ${height}`} className="overflow-visible stroke-current">
          {/* Target Lines */}
          {targets.map((t, idx) => (
            <Tooltip key={idx}>
              <TooltipTrigger asChild>
                <line 
                  x1="0" y1={getY(t.price)} x2={width} y2={getY(t.price)} 
                  stroke="#52525b" strokeWidth="1" strokeDasharray="2,2" 
                  className="cursor-help hover:stroke-zinc-300 transition-colors"
                />
              </TooltipTrigger>
              <TooltipContent side="top" className="text-[10px] font-mono">
                {t.label}: ${t.price}
              </TooltipContent>
            </Tooltip>
          ))}
          
          {/* Sparkline */}
          <path 
            d={pathD} 
            fill="none" 
            stroke={isUp ? "#10b981" : "#f43f5e"} 
            strokeWidth="1.5" 
            strokeLinecap="round" 
            strokeLinejoin="round" 
          />
          
          {/* Current Price Dot */}
          <circle 
            cx={getX(history.length - 1)} 
            cy={getY(currentPrice)} 
            r="2" 
            fill={isUp ? "#10b981" : "#f43f5e"} 
          />
        </svg>
      </div>
    </TooltipProvider>
  )
}
