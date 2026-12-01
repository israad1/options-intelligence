"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Send, Zap, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { executionApi, ExecutionRequest } from "@/lib/api/execution";
import { toast } from "sonner";
import { cn, formatPrice } from "@/lib/utils";

export function ExecutionPanel({
  symbol,
  strategy,
  limitPriceSuggestion,
  maxLoss,
  onSuccess,
}: {
  symbol: string;
  strategy: string;
  limitPriceSuggestion: number;
  maxLoss: number;
  onSuccess?: () => void;
}) {
  const [broker, setBroker] = useState<"paper" | "ibkr" | "tastytrade">("paper");
  const [orderType, setOrderType] = useState<"LMT" | "MKT">("LMT");
  const [limit, setLimit] = useState(limitPriceSuggestion);
  const [qty, setQty] = useState(1);

  const execMutation = useMutation({
    mutationFn: (req: ExecutionRequest) => executionApi.submitOrder(req),
    onSuccess: (data) => {
      if (data.status === "REJECTED") {
        toast.error(`Order Rejected: ${data.message}`);
      } else {
        toast.success(`Order ${data.status} via ${broker.toUpperCase()}`);
        if (onSuccess) onSuccess();
      }
    },
    onError: (err: any) => {
      toast.error(`Execution failed: ${err.message || "Unknown error"}`);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    execMutation.mutate({
      symbol,
      strategy_type: strategy,
      order_type: orderType,
      limit_price: orderType === "LMT" ? limit : undefined,
      quantity: qty,
      broker,
      legs: [
        { contract: `${symbol}240419C00150000`, action: "BUY", ratio: 1 },
      ], // Mock legs generator
    });
  };

  return (
    <div className="panel overflow-hidden bg-white">
      <div className="flex items-center justify-between p-5 border-b border-black/[0.04] bg-neutral-50/50">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#0071E3]" />
          <h3 className="text-[13px] font-bold text-neutral-800 tracking-tight">Order Execution</h3>
        </div>
        
        {/* Broker Selector */}
        <div className="flex p-0.5 bg-neutral-200/50 rounded-lg">
          {(["paper", "ibkr", "tastytrade"] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBroker(b)}
              className={cn(
                "px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded-md transition-all",
                broker === b
                  ? "bg-white text-[#0071E3] shadow-sm"
                  : "text-neutral-500 hover:text-neutral-700"
              )}
            >
              {b}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-5 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Order Type</label>
            <div className="flex p-1 bg-neutral-100 rounded-xl">
              {(["LMT", "MKT"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setOrderType(type)}
                  className={cn(
                    "flex-1 h-8 text-[11px] font-bold rounded-lg transition-all",
                    orderType === type
                      ? "bg-white text-neutral-800 shadow-sm border border-black/[0.04]"
                      : "text-neutral-500 hover:text-neutral-700"
                  )}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>
          
          {orderType === "LMT" && (
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Limit Price</label>
              <input
                type="number"
                step="0.01"
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="w-full h-10 px-3 bg-neutral-50 border border-black/[0.08] rounded-xl text-sm font-semibold tabular-nums focus:outline-none focus:border-[#0071E3] focus:ring-1 focus:ring-[#0071E3] transition-colors"
                required
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Quantity</label>
            <div className="flex items-center">
              <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} className="w-10 h-10 flex items-center justify-center bg-neutral-100 rounded-l-xl text-neutral-600 hover:bg-neutral-200 border border-r-0 border-black/[0.04]">-</button>
              <input
                type="number"
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                className="flex-1 h-10 px-0 text-center bg-neutral-50 border-y border-black/[0.04] text-sm font-semibold focus:outline-none"
              />
              <button type="button" onClick={() => setQty(qty + 1)} className="w-10 h-10 flex items-center justify-center bg-neutral-100 rounded-r-xl text-neutral-600 hover:bg-neutral-200 border border-l-0 border-black/[0.04]">+</button>
            </div>
          </div>
          
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Est. Max Risk</label>
            <div className="h-10 flex items-center px-3 bg-red-50/50 border border-red-100 rounded-xl text-sm font-semibold tabular-nums text-red-600">
              {formatPrice(maxLoss * qty)}
            </div>
          </div>
        </div>

        {execMutation.isSuccess && execMutation.data?.status === "FILLED" ? (
          <div className="h-12 flex items-center justify-center gap-2 bg-green-50 text-green-700 font-semibold rounded-full border border-green-200">
            <CheckCircle2 className="w-5 h-5" />
            Order Filled at {formatPrice(execMutation.data.avg_fill_price || limit)}
          </div>
        ) : execMutation.isSuccess && execMutation.data?.status === "REJECTED" ? (
          <div className="h-12 flex items-center justify-center gap-2 bg-red-50 text-red-700 font-semibold rounded-full border border-red-200">
            <XCircle className="w-5 h-5" />
            Order Rejected
          </div>
        ) : (
          <button
            type="submit"
            disabled={execMutation.isPending}
            className="w-full h-12 flex items-center justify-center gap-2 bg-[#0071E3] hover:bg-[#0071E3]/90 text-white font-semibold rounded-full shadow-sm hover:shadow transition-all disabled:opacity-50"
          >
            {execMutation.isPending ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {execMutation.isPending ? "Routing Order..." : `Transmit to ${broker.toUpperCase()}`}
          </button>
        )}
      </form>
    </div>
  );
}
