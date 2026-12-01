import * as React from "react"
import { BrainCircuit, X } from "lucide-react"

export function AIAssistantBanner() {
  const [isVisible, setIsVisible] = React.useState(true)

  if (!isVisible) return null

  return (
    <div className="relative overflow-hidden rounded-lg border border-indigo-500/30 bg-indigo-950/20 p-4 mb-6 group">
      {/* Subtle animated gradient background effect */}
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-32 h-32 rounded-full bg-indigo-500/10 blur-3xl" />
      
      <div className="relative flex items-start gap-4">
        <div className="shrink-0 rounded-full bg-indigo-500/20 p-2 border border-indigo-500/30">
          <BrainCircuit className="h-5 w-5 text-indigo-400" />
        </div>
        
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-indigo-100 mb-1">AI Pattern Recognition</h3>
          <p className="text-sm text-indigo-200/80 leading-relaxed">
            You are highly profitable on <strong className="text-indigo-100 font-semibold">Iron Condors (+18%)</strong>, 
            but you lose <strong className="text-rose-400 font-semibold">60% of the time</strong> when holding through earnings calls. 
            Consider closing positions D-1 of earnings to improve your win rate.
          </p>
        </div>
        
        <button 
          onClick={() => setIsVisible(false)}
          className="shrink-0 p-1 text-indigo-500/50 hover:text-indigo-300 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
