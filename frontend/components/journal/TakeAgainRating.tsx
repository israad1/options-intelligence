"use client"

import * as React from "react"
import { ThumbsUp, ThumbsDown } from "lucide-react"

export function TakeAgainRating({ initialRating = null }: { initialRating?: boolean | null }) {
  const [rating, setRating] = React.useState<boolean | null>(initialRating)

  return (
    <div className="border border-zinc-800 rounded-lg bg-zinc-900/50 p-4 w-full max-w-sm">
      <h4 className="text-sm font-semibold text-zinc-100 mb-1">Retrospective</h4>
      <p className="text-xs text-zinc-500 mb-4">Knowing what you know now, would you take this exact setup again?</p>
      
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => setRating(true)}
          className={`flex flex-col items-center justify-center py-4 rounded-xl border-2 transition-all ${
            rating === true 
              ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400' 
              : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300'
          }`}
        >
          <ThumbsUp className={`h-6 w-6 mb-2 ${rating === true ? 'fill-emerald-500/20' : ''}`} />
          <span className="text-sm font-semibold">Yes, Good Process</span>
        </button>
        
        <button
          onClick={() => setRating(false)}
          className={`flex flex-col items-center justify-center py-4 rounded-xl border-2 transition-all ${
            rating === false 
              ? 'bg-rose-500/10 border-rose-500 text-rose-400' 
              : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-700 hover:text-zinc-300'
          }`}
        >
          <ThumbsDown className={`h-6 w-6 mb-2 ${rating === false ? 'fill-rose-500/20' : ''}`} />
          <span className="text-sm font-semibold">No, Bad Process</span>
        </button>
      </div>
    </div>
  )
}
