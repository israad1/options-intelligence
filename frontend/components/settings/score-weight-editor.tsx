"use client";
/**
 * Score Weight Editor.
 * Allows users to create, edit, and apply custom scoring weight profiles.
 * Weights must sum to 1.0. Supports up to 5 profiles per user.
 */
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Star, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { apiClient } from "@/lib/api/client";

const WEIGHT_FACTORS = [
  { key: "iv_score", label: "IV Rank", description: "Implied volatility rank signal strength" },
  { key: "hv_iv_score", label: "HV/IV Ratio", description: "Historical vs implied vol comparison" },
  { key: "technical_score", label: "Technicals", description: "RSI, trend, MACD composite" },
  { key: "liquidity_score", label: "Liquidity", description: "Bid/ask spread, volume, open interest" },
  { key: "event_risk_score", label: "Event Risk", description: "Earnings and dividend proximity" },
  { key: "portfolio_conflict_score", label: "Portfolio Fit", description: "Concentration and conflict risk" },
];

const DEFAULT_WEIGHTS: Record<string, number> = {
  iv_score: 0.25,
  hv_iv_score: 0.15,
  technical_score: 0.20,
  liquidity_score: 0.15,
  event_risk_score: 0.15,
  portfolio_conflict_score: 0.10,
};

interface ScoreProfile {
  id: string;
  name: string;
  weights: Record<string, number>;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

function WeightSlider({
  factorKey,
  label,
  description,
  value,
  onChange,
  totalWeight,
}: {
  factorKey: string;
  label: string;
  description: string;
  value: number;
  onChange: (v: number) => void;
  totalWeight: number;
}) {
  const pct = Math.round(value * 100);
  const isOverweight = totalWeight > 1.01;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold font-mono">{label}</span>
          <span className="text-2xs font-mono text-muted-foreground ml-2">{description}</span>
        </div>
        <span className={cn(
          "text-sm font-mono font-bold tabular-nums w-10 text-right",
          isOverweight ? "text-bear" : "text-foreground"
        )}>
          {pct}%
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={60}
        step={5}
        value={pct}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        className="w-full h-1.5 appearance-none bg-border cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:w-3
          [&::-webkit-slider-thumb]:h-3
          [&::-webkit-slider-thumb]:bg-accent-electric
          [&::-webkit-slider-thumb]:border-2
          [&::-webkit-slider-thumb]:border-black"
      />
    </div>
  );
}

function ProfileCard({
  profile,
  onEdit,
}: {
  profile: ScoreProfile;
  onEdit: (p: ScoreProfile) => void;
  onDelete: (id: string) => void;
  onSetDefault: (id: string) => void;
}) {
  const qc = useQueryClient();
  const deleteMutation = useMutation({
    mutationFn: () => apiClient.delete(`/score-profiles/${profile.id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["score-profiles"] });
      toast.success("Profile deleted");
    },
  });
  const defaultMutation = useMutation({
    mutationFn: () => apiClient.patch(`/score-profiles/${profile.id}`, { is_default: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["score-profiles"] });
      toast.success(`"${profile.name}" set as default`);
    },
  });

  return (
    <div className={cn(
      "border p-3 space-y-2",
      profile.is_default ? "border-accent-electric bg-accent-electric/5" : "border-border"
    )}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {profile.is_default && <Star className="w-3.5 h-3.5 text-accent-electric fill-accent-electric" />}
          <span className="text-sm font-bold font-mono">{profile.name}</span>
        </div>
        <div className="flex items-center gap-1">
          {!profile.is_default && (
            <button
              onClick={() => defaultMutation.mutate()}
              className="text-2xs font-mono text-muted-foreground hover:text-accent-electric transition-colors px-1"
              title="Set as default"
            >
              <Star className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={() => onEdit(profile)}
            className="text-2xs font-mono text-muted-foreground hover:text-foreground transition-colors px-1"
          >
            Edit
          </button>
          <button
            onClick={() => deleteMutation.mutate()}
            disabled={deleteMutation.isPending}
            className="text-muted-foreground hover:text-bear transition-colors px-1 disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      {/* Weight bars */}
      <div className="space-y-1">
        {WEIGHT_FACTORS.map(({ key, label }) => {
          const w = profile.weights[key] ?? 0;
          return (
            <div key={key} className="flex items-center gap-2">
              <span className="text-2xs font-mono text-muted-foreground w-24 shrink-0">{label}</span>
              <div className="flex-1 h-1 bg-border relative">
                <div
                  className="absolute inset-y-0 left-0 bg-accent-electric"
                  style={{ width: `${w * 100}%` }}
                />
              </div>
              <span className="text-2xs font-mono w-8 text-right">{Math.round(w * 100)}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeightTotal({ total }: { total: number }) {
  const pct = Math.round(total * 100);
  const ok = Math.abs(total - 1.0) <= 0.01;
  return (
    <div className={cn(
      "flex items-center justify-between text-xs font-mono font-bold border-t border-border pt-2",
      ok ? "text-bull" : "text-bear"
    )}>
      <span>Total Weight</span>
      <span>{pct}% {ok ? "✓" : `(need ${100 - pct > 0 ? "+" : ""}${100 - pct}%)`}</span>
    </div>
  );
}

export function ScoreWeightEditor() {
  const qc = useQueryClient();
  const [editingProfile, setEditingProfile] = useState<ScoreProfile | null>(null);
  const [newProfileName, setNewProfileName] = useState("");
  const [weights, setWeights] = useState<Record<string, number>>(DEFAULT_WEIGHTS);
  const [showCreate, setShowCreate] = useState(false);

  const { data: profiles = [] } = useQuery<ScoreProfile[]>({
    queryKey: ["score-profiles"],
    queryFn: () => apiClient.get("/score-profiles").then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; weights: Record<string, number> }) =>
      apiClient.post("/score-profiles", payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["score-profiles"] });
      setShowCreate(false);
      setNewProfileName("");
      setWeights(DEFAULT_WEIGHTS);
      toast.success("Profile created");
    },
    onError: (e: unknown) => {
      const err = e as { response?: { data?: { detail?: string } } };
      toast.error(err.response?.data?.detail || "Could not create profile");
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<ScoreProfile> }) =>
      apiClient.patch(`/score-profiles/${id}`, payload).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["score-profiles"] });
      setEditingProfile(null);
      toast.success("Profile updated");
    },
  });

  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
  const weightError = Math.abs(totalWeight - 1.0) > 0.01;

  const handleWeightChange = (key: string, value: number) => {
    setWeights((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveNew = () => {
    if (!newProfileName.trim()) { toast.error("Enter a profile name"); return; }
    if (weightError) { toast.error("Weights must sum to 100%"); return; }
    createMutation.mutate({ name: newProfileName.trim(), weights });
  };

  const handleSaveEdit = () => {
    if (!editingProfile) return;
    if (weightError) { toast.error("Weights must sum to 100%"); return; }
    updateMutation.mutate({ id: editingProfile.id, payload: { weights } });
  };

  const startEdit = (profile: ScoreProfile) => {
    setEditingProfile(profile);
    setWeights({ ...profile.weights });
    setShowCreate(false);
  };

  const startCreate = () => {
    setShowCreate(true);
    setEditingProfile(null);
    setWeights(DEFAULT_WEIGHTS);
    setNewProfileName("");
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="section-label">Custom Score Weights</div>
        {profiles.length < 5 && (
          <button
            onClick={startCreate}
            className="flex items-center gap-1 text-2xs font-mono text-muted-foreground hover:text-accent-electric transition-colors uppercase tracking-wide"
          >
            <Plus className="w-3 h-3" /> New Profile
          </button>
        )}
      </div>
      <p className="text-2xs font-mono text-muted-foreground">
        Create named weight profiles to re-score recommendations according to your own priorities.
        Weights must sum to 100%. Up to 5 profiles.
      </p>

      {/* Existing profiles */}
      <div className="space-y-2">
        {profiles.map((p) => (
          editingProfile?.id === p.id ? (
            <div key={p.id} className="border border-accent-electric p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold font-mono">Editing: {p.name}</span>
                <button onClick={() => setEditingProfile(null)} className="text-2xs font-mono text-muted-foreground hover:text-foreground">Cancel</button>
              </div>
              {WEIGHT_FACTORS.map(({ key, label, description }) => (
                <WeightSlider
                  key={key}
                  factorKey={key}
                  label={label}
                  description={description}
                  value={weights[key] ?? 0}
                  onChange={(v) => handleWeightChange(key, v)}
                  totalWeight={totalWeight}
                />
              ))}
              <WeightTotal total={totalWeight} />
              <button
                onClick={handleSaveEdit}
                disabled={weightError || updateMutation.isPending}
                className="w-full py-2 border-2 border-accent-electric text-accent-electric text-xs font-mono font-bold hover:bg-accent-electric/5 transition-colors disabled:opacity-40"
              >
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          ) : (
            <ProfileCard
              key={p.id}
              profile={p}
              onEdit={startEdit}
              onDelete={() => {}}
              onSetDefault={() => {}}
            />
          )
        ))}
      </div>

      {/* Create new */}
      {showCreate && (
        <div className="border border-accent-electric p-4 space-y-4">
          <div className="text-sm font-bold font-mono">New Weight Profile</div>
          <input
            value={newProfileName}
            onChange={(e) => setNewProfileName(e.target.value)}
            placeholder="Profile name (e.g., IV-Focused)"
            className="w-full border border-border bg-transparent px-3 py-2 text-sm font-mono focus:outline-none focus:border-accent-electric"
            maxLength={50}
          />
          {WEIGHT_FACTORS.map(({ key, label, description }) => (
            <WeightSlider
              key={key}
              factorKey={key}
              label={label}
              description={description}
              value={weights[key] ?? 0}
              onChange={(v) => handleWeightChange(key, v)}
              totalWeight={totalWeight}
            />
          ))}
          <WeightTotal total={totalWeight} />
          <div className="flex gap-2">
            <button
              onClick={handleSaveNew}
              disabled={weightError || createMutation.isPending || !newProfileName.trim()}
              className="flex-1 py-2 border-2 border-accent-electric text-accent-electric text-xs font-mono font-bold hover:bg-accent-electric/5 transition-colors disabled:opacity-40"
            >
              {createMutation.isPending ? "Creating..." : "Create Profile"}
            </button>
            <button
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 border border-border text-xs font-mono text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {!profiles.length && !showCreate && (
        <button
          onClick={startCreate}
          className="w-full py-4 border border-dashed border-border text-2xs font-mono text-muted-foreground hover:border-accent-electric hover:text-accent-electric transition-colors"
        >
          + Create your first weight profile
        </button>
      )}
    </section>
  );
}
