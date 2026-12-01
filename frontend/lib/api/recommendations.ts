import { apiClient } from "./client";
import type {
  Recommendation,
  RecommendationListResponse,
} from "@/lib/types";

export interface FeedParams {
  page?: number;
  page_size?: number;
  min_confidence?: number;
  direction?: string;
  symbol?: string;
}

export const recommendationsApi = {
  getFeed: async (params: FeedParams = {}): Promise<RecommendationListResponse> => {
    const { data } = await apiClient.get<RecommendationListResponse>(
      "/recommendations/feed",
      { params }
    );
    return data;
  },

  generate: async (
    symbol: string,
    force_refresh = false
  ): Promise<Recommendation> => {
    const { data } = await apiClient.post<Recommendation>(
      "/recommendations/generate",
      { symbol, force_refresh }
    );
    return data;
  },

  getById: async (id: string): Promise<Recommendation> => {
    const { data } = await apiClient.get<Recommendation>(
      `/recommendations/${id}`
    );
    return data;
  },

  dismiss: async (id: string): Promise<Recommendation> => {
    const { data } = await apiClient.patch<Recommendation>(
      `/recommendations/${id}/dismiss`
    );
    return data;
  },
};
