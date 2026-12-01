"use client"

import * as React from "react"
import { Bookmark, BookmarkPlus, ChevronDown, Check } from "lucide-react"
import { Button } from "@/components/ui/button"

interface Preset {
  id: string
  name: string
  // In reality, this would contain the filter state JSON or URL search string
  searchParams: string
}

interface SavedFilterPresetsProps {
  presets: Preset[]
  currentPresetId: string | null
  onApplyPreset: (preset: Preset) => void
  onSaveCurrentAsPreset: () => void
}

export function SavedFilterPresets({
  presets,
  currentPresetId,
  onApplyPreset,
  onSaveCurrentAsPreset,
}: SavedFilterPresetsProps) {
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <div className="relative inline-block text-left">
      <div className="flex items-center space-x-1">
        <Button
          variant="outline"
          size="sm"
          className="h-8 border-zinc-800 bg-zinc-950 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50"
          onClick={() => setIsOpen(!isOpen)}
        >
          <Bookmark className="mr-2 h-3.5 w-3.5 text-zinc-500" />
          {currentPresetId ? presets.find(p => p.id === currentPresetId)?.name || 'Saved Views' : 'Saved Views'}
          <ChevronDown className="ml-2 h-3 w-3 opacity-50" />
        </Button>
      </div>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-1 w-56 origin-top-right rounded-md border border-zinc-800 bg-zinc-900 shadow-xl focus:outline-none">
          <div className="py-1">
            <div className="px-3 py-2 text-xs font-semibold text-zinc-500 uppercase tracking-wider">
              My Presets
            </div>
            
            {presets.length === 0 ? (
              <div className="px-3 py-2 text-sm text-zinc-500 italic">No saved presets</div>
            ) : (
              presets.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => {
                    onApplyPreset(preset)
                    setIsOpen(false)
                  }}
                  className="flex w-full items-center px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-zinc-50 transition-colors"
                >
                  <span className="w-4 mr-2 flex justify-center text-emerald-500">
                    {preset.id === currentPresetId && <Check className="h-3.5 w-3.5" />}
                  </span>
                  {preset.name}
                </button>
              ))
            )}
            
            <div className="border-t border-zinc-800 mt-1 pt-1">
              <button
                onClick={() => {
                  onSaveCurrentAsPreset()
                  setIsOpen(false)
                }}
                className="flex w-full items-center px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800 hover:text-blue-400 transition-colors"
              >
                <BookmarkPlus className="mr-2 h-4 w-4" />
                Save current view...
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
