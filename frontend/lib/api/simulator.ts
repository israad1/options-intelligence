import { apiClient } from "./client";

export interface SimulatorRequest {
  symbol: string;
  strategy_type: string;
  start_date: string; // ISO format date (YYYY-MM-DD)
  end_date: string;
  initial_capital: number;
}

export interface SimulatedTrade {
  id: string;
  symbol: string;
  strategy: string;
  direction: string;
  entry_date: string;
  exit_date?: string;
  entry_price: number;
  exit_price?: number;
  size: number;
  pnl: number;
  pnl_pct: number;
  status: string;
}

export interface EquitySnapshot {
  timestamp: string;
  equity: number;
}

export interface SimulatorMetrics {
  total_trades: number;
  win_rate: number;
  total_pnl: number;
  max_drawdown: number;
  sharpe_ratio: number;
}

export interface SimulatorResult {
  request: SimulatorRequest;
  metrics: SimulatorMetrics;
  equity_curve: EquitySnapshot[];
  trades: SimulatedTrade[];
}

export const simulatorApi = {
  run: async (req: SimulatorRequest): Promise<SimulatorResult> => {
    const response = await apiClient.post("/simulator/run", req);
    return response.data;
  },
};
