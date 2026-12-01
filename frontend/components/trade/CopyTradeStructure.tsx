"use client"

import * as React from "react"
import { Copy, Check } from "lucide-react"
import { Button } from "@/components/ui/button"

export function CopyTradeStructure({ tradeString }: { tradeString: string }) {
  const [copied, setCopied] = React.useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(tradeString)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error("Failed to copy", err)
    }
  }

  return (
    <div className="flex items-center space-x-2 w-full">
      <div className="flex-1 bg-zinc-950/50 border border-zinc-800 rounded px-3 py-2 text-sm font-mono text-zinc-400 select-all overflow-hidden text-ellipsis whitespace-nowrap">
        {tradeString}
      </div>
      <Button 
        variant="outline" 
        size="icon" 
        className="shrink-0 h-9 w-9 bg-zinc-900 border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100"
        onClick={handleCopy}
      >
        {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4 text-zinc-400" />}
        <span className="sr-only">Copy trade structure</span>
      </Button>
    </div>
  )
}
