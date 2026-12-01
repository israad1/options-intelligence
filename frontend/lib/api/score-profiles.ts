import { apiClient } from "./client";

export interface WeightProfile {
  id: string;
  name: string;
  weights: {
    iv_score: number;
    hv_iv_score: number;
    technical_score: number;
    liquidity_score: number;
    event_risk_score: number;
    portfolio_conflict_score: number;
  };
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface RescoreResult {
  recommendation_id: string;
  symbol: string;
  original_confidence: number;
  custom_confidence: number;
  confidence_delta: number;
  weights_used: Record<string, number>;
  profile_name: string | null;
}

export interface CreateProfilePayload {
  name: string;
  weights: WeightProfile["weights"];
  is_default?: boolean;
}

export interface RescorePayload {
  recommendation_id: string;
  profile_id?: string;
  weights?: WeightProfile["weights"];
}

export const scoreProfilesApi = {
  list: (): Promise<WeightProfile[]> =>
    apiClient.get("/score-profiles").then((r) => r.data),

  create: (payload: CreateProfilePayload): Promise<WeightProfile> =>
    apiClient.post("/score-profiles", payload).then((r) => r.data),

  update: (id: string, payload: Partial<CreateProfilePayload & { is_default: boolean }>): Promise<WeightProfile> =>
    apiClient.patch(`/score-profiles/${id}`, payload).then((r) => r.data),

  delete: (id: string): Promise<void> =>
    apiClient.delete(`/score-profiles/${id}`).then(() => undefined),

  rescore: (payload: RescorePayload): Promise<RescoreResult> =>
    apiClient.post("/score-profiles/rescore", payload).then((r) => r.data),
};
