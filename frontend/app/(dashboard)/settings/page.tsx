"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Topbar } from "@/components/layout/topbar";
import { cn } from "@/lib/utils";
import { authApi } from "@/lib/api/auth";

import { WeightAdjuster } from "@/components/settings/WeightAdjuster";
import { ProfileSelector } from "@/components/settings/ProfileSelector";
import { ScoreWeightEditor } from "@/components/settings/score-weight-editor";
import { NotificationPreferences } from "@/components/common/NotificationPreferences";
import { WatchlistManager } from "@/components/common/WatchlistManager";
const RISK_OPTS = [
  { value: "conservative", label: "Conservative",  sub: "Smaller size, lower risk scores required" },
  { value: "moderate",     label: "Moderate",       sub: "Balanced approach" },
  { value: "aggressive",   label: "Aggressive",     sub: "Larger size, wider opportunity net" },
] as const;

export default function SettingsPage() {
  const qc = useQueryClient();
  

  const [accountSize, setAccountSize] = useState("");
  const [maxPos, setMaxPos]           = useState("5");
  const [risk, setRisk]               = useState("moderate");

  const saveMutation = useMutation({
    mutationFn: async () => {
      toast.success("Settings saved");
    },
    onError: () => toast.error("Failed to save"),
  });

  return (
    <div className="flex flex-col h-full overflow-auto bg-background">
      <Topbar title="Settings" subtitle="Trading profile and preferences" />

      <main className="flex-1 p-5 max-w-lg space-y-5">

        {/* Account */}
        <div className="panel overflow-hidden">
          <div className="panel-header">
            <span className="section-label">Account</span>
          </div>
          <div className="divide-y divide-border">
            <SettingRow label="Email">
              <span className="text-xs font-mono text-muted-foreground">—</span>
            </SettingRow>
            <SettingRow label="Username">
              <span className="text-xs font-mono text-foreground">—</span>
            </SettingRow>
          </div>
        </div>

        {/* Trading profile */}
        <div className="panel overflow-hidden">
          <div className="panel-header">
            <span className="section-label">Trading Profile</span>
          </div>
          <div className="p-4 space-y-5">

            {/* Account size */}
            <div>
              <label className="section-label block mb-2">Account Size (USD)</label>
              <input
                type="number"
                value={accountSize}
                onChange={(e) => setAccountSize(e.target.value)}
                placeholder="100000"
                className="input-field w-full"
              />
              <p className="text-2xs font-mono text-muted-foreground mt-1">
                Used for position sizing calculations
              </p>
            </div>

            {/* Max position % */}
            <div>
              <label className="section-label block mb-2">
                Max Position Size — {parseFloat(maxPos || "0").toFixed(1)}%
              </label>
              <input
                type="range"
                min={1} max={20} step={0.5}
                value={maxPos}
                onChange={(e) => setMaxPos(e.target.value)}
                className="w-full accent-accent-electric"
              />
              <div className="flex justify-between text-2xs font-mono text-muted-foreground mt-1">
                <span>1%</span>
                <span>20%</span>
              </div>
            </div>

            {/* Risk tolerance */}
            <div>
              <label className="section-label block mb-2">Risk Tolerance</label>
              <div className="space-y-0 overflow-hidden border-2 border-border">
                {RISK_OPTS.map((opt, i) => (
                  <button
                    key={opt.value}
                    onClick={() => setRisk(opt.value)}
                    className={cn(
                      "w-full text-left px-4 py-3 flex items-start gap-3 transition-colors",
                      i > 0 && "border-t border-border",
                      risk === opt.value ? "bg-[rgba(0,113,227,0.07)]" : "hover:bg-[hsl(var(--surface-2))]"
                    )}
                  >
                    <div
                      className={cn(
                        "mt-0.5 w-3.5 h-3.5 border-2 rounded-full shrink-0 flex items-center justify-center",
                        risk === opt.value ? "border-[hsl(var(--accent))]" : "border-border"
                      )}
                    >
                      {risk === opt.value && (
                        <div className="w-1.5 h-1.5 rounded-full bg-[hsl(var(--accent))]" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wide">{opt.label}</div>
                      <div className="text-2xs font-mono text-muted-foreground">{opt.sub}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Save */}
            <button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending}
              className="btn-primary w-full justify-center"
            >
              {saveMutation.isPending ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>
        
        {/* Notification Preferences */}
        <div className="panel overflow-hidden mt-6">
          <div className="panel-header">
            <span className="section-label">Notifications</span>
          </div>
          <div className="p-4">
             <NotificationPreferences />
          </div>
        </div>

        {/* Watchlist Manager */}
        <div className="panel overflow-hidden mt-6">
          <div className="panel-header">
            <span className="section-label">Global Watchlist</span>
          </div>
          <div className="p-4">
             <WatchlistManager />
          </div>
        </div>

        {/* AI Algorithm Weights */}
        <div className="panel overflow-hidden mt-6">
          <div className="panel-header">
            <span className="section-label">Algorithm Weights</span>
          </div>
          <div className="p-4">
             <ProfileSelector />
             <div className="mt-4">
               <WeightAdjuster />
             </div>
          </div>
        </div>

        {/* Custom Score Weight Profiles */}
        <div className="panel overflow-hidden mt-6">
          <div className="panel-header">
            <span className="section-label">Score Weight Profiles</span>
          </div>
          <div className="p-4">
            <ScoreWeightEditor />
          </div>
        </div>

      </main>
    </div>
  );
}

function SettingRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <span className="text-2xs font-bold uppercase tracking-widest text-muted-foreground w-28 shrink-0">
        {label}
      </span>
      {children}
    </div>
  );
}
