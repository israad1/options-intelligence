"use client"

import * as React from "react"
import { Slider } from "@/components/ui/slider"
import { Calculator } from "lucide-react"

export function WhatIfSliders() {
  const [ivShift, setIvShift] = React.useState(0)
  const [daysPass, setDaysPass] = React.useState(0)
  const [underlyingShift, setUnderlyingShift] = React.useState(0)

  return (
    <div className="panel p-4 w-full">
      <div className="flex items-center gap-2 mb-4 pb-4 border-b border-[rgba(0,0,0,0.08)]">
        <Calculator className="w-4 h-4 text-accent" />
        <h3 className="text-sm font-semibold text-foreground">Simulate Greek Impact</h3>
      </div>

      <div className="space-y-6">
        <SliderControl 
          label="Implied Volatility Shift" 
          value={ivShift} 
          onChange={setIvShift} 
          min={-50} 
          max={50} 
          unit="%" 
          baseline={0}
        />
        
        <SliderControl 
          label="Days Passed" 
          value={daysPass} 
          onChange={setDaysPass} 
          min={0} 
          max={30} 
          unit=" days" 
          baseline={0}
        />

        <SliderControl 
          label="Underlying Move" 
          value={underlyingShift} 
          onChange={setUnderlyingShift} 
          min={-20} 
          max={20} 
          unit="%" 
          baseline={0}
          formatter={(v) => `${v > 0 ? '+' : ''}${v}%`}
        />
      </div>

      <div className="mt-4 pt-4 border-t border-[rgba(0,0,0,0.08)] flex justify-between items-center text-xs">
        <span className="text-[hsl(var(--foreground-2))]">Estimates use Black-Scholes</span>
        {(ivShift !== 0 || daysPass !== 0 || underlyingShift !== 0) && (
          <button 
            className="text-[hsl(var(--accent))] hover:text-[hsl(211_100%_38%)] font-medium transition-colors"
            onClick={() => {
              setIvShift(0);
              setDaysPass(0);
              setUnderlyingShift(0);
            }}
          >
            Reset Simulation
          </button>
        )}
      </div>
    </div>
  )
}

function SliderControl({ 
  label, value, onChange, min, max, unit = "", formatter 
}: { 
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; unit?: string, baseline?: number, formatter?: (v:number) => string 
}) {
  const displayValue = formatter ? formatter(value) : `${value > 0 ? '+' : ''}${value}${unit}`
  
  return (
    <div className="space-y-3">
      <div className="flex justify-between text-xs tracking-wide">
        <span className="text-[hsl(var(--foreground-2))] font-medium uppercase">{label}</span>
        <span className={`font-mono font-bold ${value !== 0 ? 'text-[hsl(var(--accent))]' : 'text-[hsl(var(--foreground-3))]'}`}>
          {displayValue}
        </span>
      </div>
      <Slider 
        value={[value]} 
        onValueChange={([val]) => onChange(val)} 
        min={min} max={max} step={1}
        className="cursor-grab active:cursor-grabbing"
        aria-label={label}
      />
    </div>
  )
}
