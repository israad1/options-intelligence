import { apiClient } from "./client";
import type { JournalEntry, JournalStats, PaginatedResponse } from "@/lib/types";

export interface JournalFilters {
  page?: number;
  page_size?: number;
  outcome?: string;
  symbol?: string;
  setup_family?: string;
  tag?: string;
}

export interface CreateJournalEntry {
  symbol: string;
  strategy_type?: string;
  setup_family?: string;
  thesis?: string;
  planned_structure?: string;
  planned_entry_price?: number;
  planned_size?: number;
  planned_max_loss?: number;
  planned_profit_target?: number;
  actual_entry_price?: number;
  actual_size?: number;
  slippage?: number;
  execution_notes?: string;
  outcome?: string;
  pnl_usd?: number;
  pnl_pct?: number;
  hold_duration_days?: number;
  user_notes?: string;
  lessons_learned?: string;
  what_went_right?: string;
  what_went_wrong?: string;
  would_take_again?: boolean;
  tags?: string[];
  emotion_tag?: string;
  position_id?: string;
  recommendation_id?: string;
}

export const journalApi = {
  list: async (
    filters: JournalFilters = {}
  ): Promise<PaginatedResponse<JournalEntry>> => {
    const { data } = await apiClient.get("/journal/entries", {
      params: filters,
    });
    return data;
  },

  create: async (payload: CreateJournalEntry): Promise<JournalEntry> => {
    const { data } = await apiClient.post<JournalEntry>(
      "/journal/entries",
      payload
    );
    return data;
  },

  getById: async (id: string): Promise<JournalEntry> => {
    const { data } = await apiClient.get<JournalEntry>(
      `/journal/entries/${id}`
    );
    return data;
  },

  update: async (
    id: string,
    payload: Partial<CreateJournalEntry>
  ): Promise<JournalEntry> => {
    const { data } = await apiClient.patch<JournalEntry>(
      `/journal/entries/${id}`,
      payload
    );
    return data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/journal/entries/${id}`);
  },

  requestAiReview: async (id: string): Promise<JournalEntry> => {
    const { data } = await apiClient.post<JournalEntry>(
      `/journal/entries/${id}/ai-review`
    );
    return data;
  },

  getStats: async (): Promise<JournalStats> => {
    const { data } = await apiClient.get<JournalStats>("/journal/stats");
    return data;
  },
};
