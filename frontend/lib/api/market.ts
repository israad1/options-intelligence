import { apiClient } from "./client";

export interface MarketRegime {
  regime: "TRENDING_BULL" | "TRENDING_BEAR" | "HIGH_VOL" | "RANGE_BOUND" | "MIXED";
  confidence: number;
  label: string;
  description: string;
  dominant_direction: "bullish" | "bearish" | "mixed";
  avg_iv_score: number;
  avg_technical_score: number;
  avg_confidence_score: number;
  signal_count: number;
  bull_pct: number;
  bear_pct: number;
  strategy_suggestion: string;
}

export const marketApi = {
  getRegime: (): Promise<MarketRegime> =>
    apiClient.get("/market/regime").then((r) => r.data),
};
