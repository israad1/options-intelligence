import * as React from "react"
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"
import { cn } from "@/lib/utils"

interface SortableColumnHeaderProps extends React.HTMLAttributes<HTMLButtonElement> {
  title: string
  isSortable?: boolean
  sortDirection?: "asc" | "desc" | null
  onSort?: () => void
}

export function SortableColumnHeader({
  title,
  isSortable = true,
  sortDirection = null,
  onSort,
  className,
  ...props
}: SortableColumnHeaderProps) {
  if (!isSortable) {
    return <div className={cn("text-xs font-medium text-zinc-500 uppercase tracking-wider select-none", className)}>{title}</div>
  }

  return (
    <button
      type="button"
      onClick={onSort}
      className={cn(
        "group inline-flex items-center space-x-1 text-xs font-medium text-zinc-500 uppercase tracking-wider hover:text-zinc-100 transition-colors select-none",
        className
      )}
      {...props}
    >
      <span>{title}</span>
      <span className="flex-none p-0.5 rounded text-zinc-600 group-hover:bg-zinc-800 transition-colors">
        {sortDirection === "desc" ? (
          <ArrowDown className="h-3 w-3 text-zinc-100" />
        ) : sortDirection === "asc" ? (
          <ArrowUp className="h-3 w-3 text-zinc-100" />
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
        )}
      </span>
    </button>
  )
}
