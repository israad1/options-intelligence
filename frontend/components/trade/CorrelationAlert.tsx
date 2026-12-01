import * as React from "react"
import { AlertTriangle } from "lucide-react"

export function CorrelationAlert({ 
  score = 0.85, 
  conflictType = "delta_heavy",
  relatedSymbols = ["QQQ", "MSFT"]
}: {
  score?: number
  conflictType?: "delta_heavy" | "sector_heavy" | "gamma_risk"
  relatedSymbols?: string[]
}) {
  // If score is low, we don't need to render an alert
  if (score < 0.6) return null

  const isSevere = score >= 0.8

  const getMessage = () => {
    switch(conflictType) {
      case "delta_heavy": return "Directional Concentration. You are already heavily Long Delta in this sector."
      case "sector_heavy": return "Sector Concentration. Margin requirement overlaps with existing exposure."
      case "gamma_risk": return "High Gamma exposure. Expiry clusters with your current book."
      default: return "Portfolio correlation risk detected."
    }
  }

  return (
    <div 
      className={`mb-4 flex gap-3 p-3 rounded-lg border text-sm ${
        isSevere 
          ? "bg-rose-500/10 border-rose-500/30 text-rose-300" 
          : "bg-amber-500/10 border-amber-500/30 text-amber-300"
      }`}
      role="alert"
    >
      <div className="shrink-0 mt-0.5">
        <AlertTriangle className={`h-4 w-4 ${isSevere ? "text-rose-500" : "text-amber-500"}`} />
      </div>
      <div>
        <p className="font-semibold mb-0.5">
          {isSevere ? "High Correlation Risk" : "Moderate Risk Overlap"}
        </p>
        <p className={isSevere ? "text-rose-400" : "text-amber-400/80"}>
          {getMessage()}
        </p>
        {relatedSymbols.length > 0 && (
          <p className={`mt-1 font-mono text-xs ${isSevere ? "text-rose-500" : "text-amber-500"}`}>
            Conflicts with: {relatedSymbols.join(", ")}
          </p>
        )}
      </div>
    </div>
  )
}
