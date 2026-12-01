import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip"
import { ArrowUpRight, ArrowDownRight } from "lucide-react"

export function ScoreDeltaBadge({ delta, reason }: { delta: number, reason: string }) {
  if (delta === 0) return null;
  const isUp = delta > 0;
  
  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className={`font-mono tabular-nums text-xs cursor-default hover:bg-zinc-800 ${isUp ? 'text-emerald-500 border-emerald-500/20' : 'text-rose-500 border-rose-500/20'}`}>
            {isUp ? <ArrowUpRight className="w-3 h-3 mr-0.5" /> : <ArrowDownRight className="w-3 h-3 mr-0.5" />}
            {Math.abs(delta)}
          </Badge>
        </TooltipTrigger>
        <TooltipContent className="text-xs max-w-[200px] text-center">
          <p>{reason}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
