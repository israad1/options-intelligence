"use client"

import * as React from "react"
import { Switch } from "@/components/ui/switch"

export function NotificationPreferences() {
  const [prefs, setPrefs] = React.useState({
    newHighConviction: true,
    riskAlerts: true,
    weeklyDigest: false,
    earningsWatch: true,
  })

  const toggle = (key: keyof typeof prefs) => {
    setPrefs(p => ({ ...p, [key]: !p[key] }))
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-zinc-100">Alert Preferences</h3>
        <p className="text-sm text-zinc-500">Manage what factors trigger an out-of-app notification.</p>
      </div>

      <div className="space-y-4">
        {/* Item */}
        <div className="flex items-center justify-between p-4 border border-zinc-800 rounded-lg bg-zinc-900/40">
          <div>
            <h4 className="text-sm font-medium text-zinc-200">High Conviction Opportunities</h4>
            <p className="text-xs text-zinc-500 mt-1">Notify when an opportunity scores above 90.</p>
          </div>
          <Switch checked={prefs.newHighConviction} onCheckedChange={() => toggle('newHighConviction')} />
        </div>

        {/* Item */}
        <div className="flex items-center justify-between p-4 border border-zinc-800 rounded-lg bg-zinc-900/40">
          <div>
            <h4 className="text-sm font-medium text-zinc-200">Portfolio Risk Alerts</h4>
            <p className="text-xs text-zinc-500 mt-1">Warnings on margin threshold, days to expiry {"<"} 3, or high correlation.</p>
          </div>
          <Switch checked={prefs.riskAlerts} onCheckedChange={() => toggle('riskAlerts')} />
        </div>

        {/* Item */}
        <div className="flex items-center justify-between p-4 border border-zinc-800 rounded-lg bg-zinc-900/40">
          <div>
            <h4 className="text-sm font-medium text-zinc-200">Watchlist Earnings Warning</h4>
            <p className="text-xs text-zinc-500 mt-1">Alert when a watchlist symbol has earnings within 5 days.</p>
          </div>
          <Switch checked={prefs.earningsWatch} onCheckedChange={() => toggle('earningsWatch')} />
        </div>
      </div>
    </div>
  )
}
