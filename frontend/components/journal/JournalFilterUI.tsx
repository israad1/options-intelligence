"use client"

import * as React from "react"
import { Filter, X } from "lucide-react"
import { Button } from "@/components/ui/button"

export function JournalFilterUI() {
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <div className="relative">
      <Button 
        variant="outline" 
        size="sm" 
        className="h-8 border-zinc-800 bg-zinc-950 text-zinc-300 group hover:bg-zinc-800"
        onClick={() => setIsOpen(!isOpen)}
      >
        <Filter className="w-3.5 h-3.5 mr-2 text-zinc-500 group-hover:text-zinc-300" />
        Filters
        {/* Active counter badge */}
        <span className="ml-2 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-500">
          2
        </span>
      </Button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-72 p-4 bg-zinc-900 border border-zinc-800 rounded-lg shadow-xl z-50 animate-in fade-in zoom-in-95 duration-100">
          <div className="flex justify-between items-center mb-4">
            <h4 className="text-sm font-semibold text-zinc-100">Filter Journal</h4>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setIsOpen(false)}>
              <X className="h-3 w-3 text-zinc-400" />
            </Button>
          </div>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Outcome</label>
              <div className="flex flex-wrap gap-2">
                <BadgeSelect label="Win" active={true} />
                <BadgeSelect label="Loss" active={false} />
                <BadgeSelect label="Scratch" active={false} />
              </div>
            </div>
            
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Strategy</label>
              <select className="w-full bg-zinc-950 border border-zinc-800 rounded text-sm text-zinc-300 px-3 py-1.5 outline-none focus:border-emerald-500">
                <option>All Strategies</option>
                <option>Iron Condor</option>
                <option>Bull Put Spread</option>
              </select>
            </div>
          </div>
          
          <div className="mt-6 flex gap-2">
            <Button variant="secondary" className="w-full text-xs h-8">Clear</Button>
            <Button className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs h-8">Apply</Button>
          </div>
        </div>
      )}
    </div>
  )
}

function BadgeSelect({ label, active }: { label: string, active: boolean }) {
  return (
    <button className={`px-3 py-1 border rounded-full text-xs font-medium transition-colors ${
      active 
        ? 'bg-zinc-100 text-zinc-900 border-zinc-100' 
        : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-600 hover:text-zinc-300'
    }`}>
      {label}
    </button>
  )
}
