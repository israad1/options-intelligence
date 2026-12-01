import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { CalendarClock } from "lucide-react"

export function ExpiryUrgencyBadge({ daysToExpiry }: { daysToExpiry: number }) {
  const isCritical = daysToExpiry <= 2
  const isWarning = daysToExpiry > 2 && daysToExpiry <= 7
  
  const urgencyClass = isCritical 
    ? "bg-rose-500/10 text-rose-500 border-rose-500/20" 
    : isWarning 
      ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
      : "bg-zinc-800 text-zinc-400 border-zinc-700"

  return (
    <Badge variant="outline" className={`font-mono text-xs shadow-sm ${urgencyClass} flex items-center`}>
      <CalendarClock className="w-3 h-3 mr-1" />
      {daysToExpiry} DTE
    </Badge>
  )
}
