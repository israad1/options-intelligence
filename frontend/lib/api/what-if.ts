import { apiClient } from "./client";

export interface WhatIfParams {
  price_change_pct: number;  // -0.5 to 0.5
  iv_change_pct: number;     // -0.9 to 2.0
  dte_days: number;          // 1 to 365
}

export interface WhatIfResponse {
  baseline_confidence: number;
  what_if_confidence: number;
  confidence_delta: number;
  adjusted_price: number;
  adjusted_iv: number;
  adjusted_iv_rank: number;
  dte_days: number;
  factor_scores: Record<string, number>;
  baseline_factor_scores: Record<string, number>;
  factor_deltas: Record<string, number>;
  adjusted_max_loss: number | null;
  adjusted_max_gain: number | null;
}

export interface SimilarTrade {
  entry_id: string;
  symbol: string;
  strategy_type: string | null;
  outcome: string | null;
  pnl_usd: number | null;
  pnl_pct: number | null;
  similarity_score: number;
  similarity_reasons: string[];
  entry_date: string;
  hold_duration_days: number | null;
  thesis: string | null;
}

export const whatIfApi = {
  compute: (recommendationId: string, params: WhatIfParams): Promise<WhatIfResponse> =>
    apiClient.get(`/recommendations/${recommendationId}/what-if`, { params }).then((r) => r.data),

  getSimilarTrades: (recommendationId: string, limit = 5): Promise<SimilarTrade[]> =>
    apiClient.get(`/recommendations/${recommendationId}/similar-trades`, {
      params: { limit },
    }).then((r) => r.data),
};
