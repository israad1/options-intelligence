import { apiClient } from "./client";

export interface CorrelationWarning {
  warning_type: string;
  severity: "low" | "medium" | "high" | "critical";
  symbols: string[];
  message: string;
  detail: string;
  metric_value: number;
  suggested_action: string;
}

export interface HedgeSuggestion {
  hedge_type: string;
  priority: "high" | "medium" | "low";
  title: string;
  rationale: string;
  suggested_instrument: string;
  suggested_strategy: string;
  estimated_cost_pct: string;
  size_guidance: string;
  risk_reduction: string;
}

export const portfolioIntelligenceApi = {
  getCorrelationWarnings: (params?: {
    new_symbol?: string;
    new_sector?: string;
    new_delta?: number;
  }): Promise<CorrelationWarning[]> =>
    apiClient.get("/portfolio/correlation-warnings", { params }).then((r) => r.data),

  getHedgeSuggestions: (): Promise<HedgeSuggestion[]> =>
    apiClient.get("/portfolio/hedge-suggestions").then((r) => r.data),
};
