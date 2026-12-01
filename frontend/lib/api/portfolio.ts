import { apiClient } from "./client";
import type { PortfolioSummary, Position } from "@/lib/types";

export interface CreatePositionPayload {
  symbol: string;
  is_paper: boolean;
  legs: Array<{
    option_type: "call" | "put";
    strike: number;
    expiry: string;
    quantity: number;
    direction: "long" | "short";
    entry_price: number;
  }>;
  recommendation_id?: string;
}

export const portfolioApi = {
  getSummary: async (): Promise<PortfolioSummary> => {
    const { data } = await apiClient.get<PortfolioSummary>("/portfolio/summary");
    return data;
  },

  getPositions: async (status = "open"): Promise<Position[]> => {
    const { data } = await apiClient.get<Position[]>("/portfolio/positions", {
      params: { status_filter: status },
    });
    return data;
  },

  createPosition: async (payload: CreatePositionPayload): Promise<Position> => {
    const { data } = await apiClient.post<Position>(
      "/portfolio/positions",
      payload
    );
    return data;
  },

  closePosition: async (id: string): Promise<void> => {
    await apiClient.delete(`/portfolio/positions/${id}`);
  },
};
