"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip"
import { X, Loader2 } from "lucide-react"

interface DismissRecommendationButtonProps {
  opportunityId: string;
  onDismiss: (id: string) => Promise<void> | void;
}

export function DismissRecommendationButton({ opportunityId, onDismiss }: DismissRecommendationButtonProps) {
  const [isPending, setIsPending] = React.useState(false);

  const handleDismiss = async () => {
    setIsPending(true);
    try {
      await onDismiss(opportunityId);
    } catch (e) {
      setIsPending(false); // Only reset on error. On success, the row should unmount.
    }
  }

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-8 w-8 text-zinc-500 hover:text-zinc-100 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={handleDismiss}
            disabled={isPending}
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
            <span className="sr-only">Dismiss</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="left" className="text-xs">
          <p>Hide this opportunity</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
