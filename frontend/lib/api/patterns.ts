import { apiClient } from "./client";

export interface PatternsJson {
  strengths: string[];
  weaknesses: string[];
  best_setup: string;
  worst_setup: string;
  emotion_impact: string;
  suggested_adjustments: string[];
  insight: string;
}

export interface AIPatternSummary {
  entries_analyzed: number;
  pattern_text: string | null;
  patterns_json: PatternsJson | Record<string, unknown>;
  generated_at: string;
  status: "idle" | "generating" | "ready" | "failed";
}

export interface CalendarDay {
  date: string;
  pnl: number;
  trade_count: number;
  outcome_summary: string | null;
}

export const patternsApi = {
  getAIPatternSummary: (): Promise<AIPatternSummary> =>
    apiClient.get("/journal/ai-pattern-summary").then((r) => r.data),

  triggerPatternAnalysis: (): Promise<AIPatternSummary> =>
    apiClient.post("/journal/ai-pattern-summary/generate").then((r) => r.data),

  getPnLCalendar: (days = 365): Promise<CalendarDay[]> =>
    apiClient.get("/journal/pnl-calendar", { params: { days } }).then((r) => r.data),
};
