"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, X, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { cn, formatPrice, pnlColor } from "@/lib/utils";
import { portfolioApi, type CreatePositionPayload } from "@/lib/api/portfolio";
import type { Position } from "@/lib/types";

/* ─── Add-position modal ─────────────────────────────────────────────────────── */
interface LegDraft {
  option_type: "call" | "put";
  direction: "long" | "short";
  strike: string;
  expiry: string;
  quantity: string;
  entry_price: string;
}

const BLANK_LEG: LegDraft = {
  option_type: "call",
  direction: "long",
  strike: "",
  expiry: "",
  quantity: "1",
  entry_price: "",
};

export function PositionFormModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [symbol, setSymbol] = useState("");
  const [legs, setLegs] = useState<LegDraft[]>([{ ...BLANK_LEG }]);

  const createMutation = useMutation({
    mutationFn: (payload: CreatePositionPayload) => portfolioApi.createPosition(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolio"] });
      toast.success("Position added");
      onClose();
    },
    onError: () => toast.error("Failed to add position"),
  });

  const updateLeg = (i: number, field: keyof LegDraft, value: string) => {
    setLegs((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l));
  };

  const addLeg = () => setLegs((prev) => [...prev, { ...BLANK_LEG }]);

  const removeLeg = (i: number) => {
    if (legs.length === 1) return;
    setLegs((prev) => prev.filter((_, idx) => idx !== i));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!symbol.trim()) return toast.error("Enter a symbol");

    const parsedLegs = legs.map((l) => ({
      option_type: l.option_type,
      direction: l.direction,
      strike: Number(l.strike),
      expiry: l.expiry,
      quantity: Number(l.quantity),
      entry_price: Number(l.entry_price),
    }));

    createMutation.mutate({
      symbol: symbol.trim().toUpperCase(),
      is_paper: true,
      legs: parsedLegs,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="panel w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="panel-header flex items-center justify-between shrink-0">
          <span className="section-label">Add Paper Position</span>
          <button onClick={onClose} className="btn-ghost w-7 h-7 p-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 space-y-4 overflow-y-auto flex-1">
            {/* Symbol */}
            <div>
              <label className="text-2xs font-bold uppercase tracking-widest text-muted-foreground block mb-1">
                Underlying Symbol
              </label>
              <input
                value={symbol}
                onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                placeholder="e.g. AAPL"
                required
                className="input-field w-40 font-mono font-bold uppercase tracking-widest"
              />
            </div>

            {/* Legs */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="section-label">Option Legs</span>
                <button type="button" onClick={addLeg} className="btn-secondary text-2xs h-7">
                  <Plus className="w-3 h-3" /> Add Leg
                </button>
              </div>

              {legs.map((leg, i) => (
                <div key={i} className="panel-inset p-3 space-y-2">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-2xs font-bold font-mono text-muted-foreground">
                      LEG {i + 1}
                    </span>
                    {legs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLeg(i)}
                        className="btn-ghost w-6 h-6 p-0 text-bear hover:text-bear"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {/* Call/Put */}
                    <div>
                      <label className="text-2xs font-mono text-muted-foreground block mb-1">Type</label>
                      <div className="flex border border-border">
                        {(["call", "put"] as const).map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => updateLeg(i, "option_type", t)}
                            className={cn(
                              "flex-1 h-8 text-2xs font-bold uppercase tracking-widest transition-colors",
                              leg.option_type === t
                                ? "bg-accent-electric text-black"
                                : "text-muted-foreground hover:bg-surface-3"
                            )}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Long/Short */}
                    <div>
                      <label className="text-2xs font-mono text-muted-foreground block mb-1">Direction</label>
                      <div className="flex border border-border">
                        {(["long", "short"] as const).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => updateLeg(i, "direction", d)}
                            className={cn(
                              "flex-1 h-8 text-2xs font-bold uppercase tracking-widest transition-colors",
                              leg.direction === d
                                ? d === "long" ? "bg-bull text-black" : "bg-bear text-white"
                                : "text-muted-foreground hover:bg-surface-3"
                            )}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <label className="text-2xs font-mono text-muted-foreground block mb-1">Strike ($)</label>
                      <input
                        type="number"
                        value={leg.strike}
                        onChange={(e) => updateLeg(i, "strike", e.target.value)}
                        placeholder="150.00"
                        required
                        step="0.5"
                        className="input-field w-full font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-2xs font-mono text-muted-foreground block mb-1">Expiry</label>
                      <input
                        type="date"
                        value={leg.expiry}
                        onChange={(e) => updateLeg(i, "expiry", e.target.value)}
                        required
                        className="input-field w-full font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-2xs font-mono text-muted-foreground block mb-1">Qty (contracts)</label>
                      <input
                        type="number"
                        value={leg.quantity}
                        onChange={(e) => updateLeg(i, "quantity", e.target.value)}
                        min="1"
                        step="1"
                        required
                        className="input-field w-full font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-2xs font-mono text-muted-foreground block mb-1">Premium ($)</label>
                      <input
                        type="number"
                        value={leg.entry_price}
                        onChange={(e) => updateLeg(i, "entry_price", e.target.value)}
                        placeholder="2.50"
                        required
                        step="0.01"
                        className="input-field w-full font-mono"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="shrink-0 border-t-2 border-border p-4 flex gap-2">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="btn-primary flex-1"
            >
              {createMutation.isPending
                ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                : <Plus className="w-3.5 h-3.5" />}
              Add Position
            </button>
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Positions list ─────────────────────────────────────────────────────────── */
export function PositionsList({ positions }: { positions: Position[] }) {
  const qc = useQueryClient();

  const closeMutation = useMutation({
    mutationFn: (id: string) => portfolioApi.closePosition(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["portfolio"] });
      toast.success("Position closed");
    },
    onError: () => toast.error("Failed to close position"),
  });

  if (!positions.length) return null;

  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <span className="section-label">Open Positions</span>
        <span className="badge badge-accent">{positions.length}</span>
      </div>
      <table className="data-table">
        <thead>
          <tr>
            {["Symbol", "Strategy", "Entry Cost", "Current", "Unrealized P&L", "Days", "Expiry", ""].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {positions.map((pos) => (
            <tr key={pos.id} className="group">
              <td>
                <div className="flex items-center gap-2">
                  <span className="font-bold font-mono text-sm">{pos.symbol}</span>
                  {pos.is_paper && <span className="badge badge-muted text-2xs">PAPER</span>}
                </div>
              </td>
              <td>
                <span className="text-2xs font-mono text-muted-foreground">
                  {pos.legs?.map((l) => `${l.direction.toUpperCase()} ${l.strike} ${l.option_type.toUpperCase()}`).join(" / ") ?? "—"}
                </span>
              </td>
              <td className="data-cell font-mono">{formatPrice(pos.entry_cost_basis)}</td>
              <td className="data-cell font-mono">{formatPrice(pos.current_value)}</td>
              <td>
                <div className={cn("data-cell font-bold", pnlColor(pos.unrealized_pnl))}>
                  {pos.unrealized_pnl != null
                    ? `${pos.unrealized_pnl >= 0 ? "+" : ""}${formatPrice(pos.unrealized_pnl)}`
                    : "—"}
                  {pos.unrealized_pnl_pct != null && (
                    <span className="text-2xs ml-1 font-normal opacity-70">
                      ({pos.unrealized_pnl_pct >= 0 ? "+" : ""}{pos.unrealized_pnl_pct.toFixed(1)}%)
                    </span>
                  )}
                </div>
              </td>
              <td className="data-cell text-muted-foreground">{pos.days_in_trade ?? "—"}d</td>
              <td className="data-cell text-muted-foreground font-mono text-2xs">
                {pos.expiry_date ? new Date(pos.expiry_date).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—"}
              </td>
              <td>
                <button
                  onClick={() => closeMutation.mutate(pos.id)}
                  disabled={closeMutation.isPending}
                  className="opacity-0 group-hover:opacity-100 transition-opacity btn-secondary h-6 text-2xs text-bear border-bear/50 hover:bg-bear/10"
                >
                  Close
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
