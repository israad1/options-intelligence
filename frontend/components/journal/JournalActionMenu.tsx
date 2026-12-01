"use client"

import * as React from "react"
import { MoreHorizontal, Edit2, Trash2 } from "lucide-react"

// A simplified dropdown for actions, typically we'd use shadcn DropdownMenu
export function JournalActionMenu({ id }: { id: string }) {
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <div className="relative inline-block text-left">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="p-1.5 text-zinc-500 hover:text-zinc-100 hover:bg-zinc-800 rounded transition-colors"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-50 w-36 bg-zinc-900 border border-zinc-800 rounded-md shadow-xl py-1">
            <button className="flex items-center w-full px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50">
              <Edit2 className="h-3 w-3 mr-2" />
              Edit Note
            </button>
            <div className="h-px bg-zinc-800 my-1" />
            <button className="flex items-center w-full px-3 py-1.5 text-xs text-rose-500 hover:bg-zinc-800 hover:text-rose-400">
              <Trash2 className="h-3 w-3 mr-2" />
              Delete Log
            </button>
          </div>
        </>
      )}
    </div>
  )
}
