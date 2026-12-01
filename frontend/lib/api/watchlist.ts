import { apiClient } from "./client";
import type { Watchlist } from "@/lib/types";

export const watchlistApi = {
  list: async (): Promise<Watchlist[]> => {
    const { data } = await apiClient.get<Watchlist[]>("/watchlist");
    return data;
  },

  create: async (payload: { name: string; symbols: string[] }): Promise<Watchlist> => {
    const { data } = await apiClient.post<Watchlist>("/watchlist", payload);
    return data;
  },

  addSymbol: async (id: string, symbol: string): Promise<Watchlist> => {
    const { data } = await apiClient.post<Watchlist>(`/watchlist/${id}/symbols`, { symbol });
    return data;
  },

  removeSymbol: async (id: string, symbol: string): Promise<Watchlist> => {
    const { data } = await apiClient.delete<Watchlist>(`/watchlist/${id}/symbols/${symbol}`);
    return data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/watchlist/${id}`);
  },
};
