"use client"

import * as React from "react"
import { UploadCloud, FileSpreadsheet, AlertCircle, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"

export function BrokerImportModal() {
  const [dragActive, setDragActive] = React.useState(false)
  const [file, setFile] = React.useState<File | null>(null)
  const [status, setStatus] = React.useState<"idle" | "parsing" | "success" | "error">("idle")

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0])
    }
  }

  const handleImport = () => {
    setStatus("parsing")
    // Mock parsing
    setTimeout(() => {
      setStatus("success")
    }, 1500)
  }

  return (
    <div className="max-w-xl w-full border border-zinc-800 rounded-xl bg-zinc-950 shadow-2xl p-6">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-zinc-100">Import Broker History</h2>
        <p className="text-sm text-zinc-400 mt-1">Upload a CSV from ThinkOrSwim or Interactive Brokers to backfill your journal.</p>
      </div>

      {status === "idle" && (
        <div 
          className={`relative border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center transition-colors ${
            dragActive 
              ? "border-emerald-500 bg-emerald-500/5 text-emerald-400" 
              : file 
                ? "border-zinc-700 bg-zinc-900/50 text-zinc-300" 
                : "border-zinc-800 bg-zinc-900/20 text-zinc-500 hover:bg-zinc-900/40 hover:border-zinc-700"
          }`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          {file ? (
            <>
              <FileSpreadsheet className="h-10 w-10 text-emerald-500 mb-3" />
              <p className="font-medium text-emerald-400">{file.name}</p>
              <p className="text-xs text-zinc-500 mt-1">{(file.size / 1024).toFixed(1)} KB • Ready to parse</p>
              <button 
                onClick={() => setFile(null)} 
                className="absolute top-4 right-4 text-xs text-zinc-500 hover:text-rose-400 underline"
              >
                Remove
              </button>
            </>
          ) : (
            <>
              <UploadCloud className="h-10 w-10 mb-3" />
              <p className="font-semibold text-zinc-300">Drag & drop your CSV file here</p>
              <p className="text-xs mt-1">or click to browse from your computer</p>
            </>
          )}
        </div>
      )}

      {status === "parsing" && (
        <div className="border border-zinc-800 rounded-xl p-10 flex flex-col items-center justify-center bg-zinc-900/30">
          <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-4" />
          <p className="font-medium text-zinc-300">Parsing transaction records...</p>
        </div>
      )}

      {status === "success" && (
        <div className="border border-emerald-500/30 bg-emerald-500/10 rounded-xl p-8 flex flex-col items-center justify-center text-center">
          <CheckCircle2 className="h-12 w-12 text-emerald-500 mb-3" />
          <p className="text-lg font-bold text-emerald-400">Import Successful</p>
          <p className="text-sm text-emerald-500/70 mt-1">42 trades have been added to your journal.</p>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-amber-500/80 bg-amber-500/10 px-3 py-1.5 rounded-md border border-amber-500/20">
          <AlertCircle className="h-3 w-3" />
          <span>Only standard option structures are supported currently.</span>
        </div>
        <div className="flex gap-3">
          <Button variant="ghost">Cancel</Button>
          <Button 
            disabled={!file || status !== "idle"} 
            onClick={handleImport}
            className="bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            {status === "idle" ? "Parse Data" : status === "parsing" ? "Processing..." : "Done"}
          </Button>
        </div>
      </div>
    </div>
  )
}
