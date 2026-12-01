"use client"

import * as React from "react"
import { Sparkles, Activity, ShieldCheck } from "lucide-react"

const profiles = [
  { id: "balanced", name: "Balanced Hybrid", icon: Activity, desc: "Equal weight across technicals and vol." },
  { id: "value", name: "Value / Contrarian", icon: ShieldCheck, desc: "Heavily weights reversion and support zones." },
  { id: "momentum", name: "Momentum Breakout", icon: Sparkles, desc: "Prioritizes volume burst and fast technicals." },
]

export function ProfileSelector() {
  const [selected, setSelected] = React.useState("balanced")

  return (
    <div className="space-y-4 mb-8">
      <div>
        <h3 className="text-sm font-medium text-zinc-100">Quick Select Profile</h3>
        <p className="text-xs text-zinc-500 mb-3">Load a pre-configured weight distribution.</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {profiles.map(profile => {
          const Icon = profile.icon
          const isActive = selected === profile.id
          
          return (
            <button
              key={profile.id}
              onClick={() => setSelected(profile.id)}
              className={`p-4 rounded-xl border-2 text-left transition-all ${
                isActive 
                  ? 'border-blue-500 bg-blue-500/10' 
                  : 'border-zinc-800 bg-zinc-900/40 hover:border-zinc-700 hover:bg-zinc-800/80'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                <Icon className={`h-4 w-4 ${isActive ? 'text-blue-400' : 'text-zinc-500'}`} />
                <span className={`text-sm font-semibold ${isActive ? 'text-blue-100' : 'text-zinc-300'}`}>
                  {profile.name}
                </span>
              </div>
              <p className={`text-xs ${isActive ? 'text-blue-300/80' : 'text-zinc-500'}`}>
                {profile.desc}
              </p>
            </button>
          )
        })}
      </div>
    </div>
  )
}
