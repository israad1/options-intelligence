import { apiClient } from "./client";

export interface OrderLeg {
  contract: string;
  action: "BUY" | "SELL";
  ratio: number;
}

export interface ExecutionRequest {
  symbol: string;
  strategy_type: string;
  order_type: "LMT" | "MKT";
  limit_price?: number;
  quantity: number;
  legs: OrderLeg[];
  broker: "paper" | "ibkr" | "tastytrade";
}

export interface ExecutionResponse {
  order_id: string;
  status: string;
  filled_qty: number;
  avg_fill_price?: number;
  timestamp: string;
  message: string;
}

export const executionApi = {
  submitOrder: async (req: ExecutionRequest): Promise<ExecutionResponse> => {
    const response = await apiClient.post("/execute/", req);
    return response.data;
  },
};
