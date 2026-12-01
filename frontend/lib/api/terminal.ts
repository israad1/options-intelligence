/**
 * Terminal API — calls the platform11 backend with realistic mock fallbacks
 * so the pages work on Vercel without a running backend.
 */

const TERMINAL_BASE = process.env.NEXT_PUBLIC_TERMINAL_API_URL ?? "http://localhost:8010";

async function terminalGet<T>(path: string, mock: T): Promise<T> {
  try {
    const res = await fetch(`${TERMINAL_BASE}${path}`, { next: { revalidate: 60 } });
    if (!res.ok) throw new Error(`${res.status}`);
    return res.json() as Promise<T>;
  } catch {
    return mock;
  }
}

// ── Types ────────────────────────────────────────────────────────────────────

export interface FlowAnomaly {
  ticker: string;
  strike: number;
  option_type: string;
  expiry: string;
  volume: number;
  open_interest: number;
  relative_ratio: number;
  dollar_value: number;
  buy_pressure: number;
  is_hot: boolean;
}

export interface EarningsEntry {
  ticker: string;
  earnings_date: string;
  days_until: number;
  implied_move_pct: number;
  is_cheap_straddle: boolean;
}

export interface VolLabData {
  ticker: string;
  current_iv: number;
  iv_rank: number;
  hv_10d: number;
  hv_30d: number;
  hv_60d: number;
  iv_hv_spread: number;
  skew: Array<{ strike: number; call_iv: number; put_iv: number }>;
  term_structure: Array<{ expiry: string; atm_iv: number }>;
  iv_history: Array<{ date: string; iv: number; hv_30d: number }>;
}

export interface MacroData {
  vix: number;
  spy: number;
  risk_free_rate: number;
}

// ── Mock data ────────────────────────────────────────────────────────────────

const MOCK_FLOW: FlowAnomaly[] = [
  { ticker: "NVDA", strike: 900, option_type: "call", expiry: "2025-01-17", volume: 42800, open_interest: 18200, relative_ratio: 8.4, dollar_value: 5_200_000, buy_pressure: 0.81, is_hot: true },
  { ticker: "AAPL", strike: 185, option_type: "put",  expiry: "2024-12-20", volume: 31400, open_interest: 9800,  relative_ratio: 5.7, dollar_value: 1_800_000, buy_pressure: 0.34, is_hot: true },
  { ticker: "SPY",  strike: 490, option_type: "call", expiry: "2024-12-27", volume: 28900, open_interest: 44200, relative_ratio: 3.2, dollar_value: 3_100_000, buy_pressure: 0.62, is_hot: false },
  { ticker: "TSLA", strike: 250, option_type: "call", expiry: "2025-01-17", volume: 19700, open_interest: 7300,  relative_ratio: 4.9, dollar_value: 980_000,   buy_pressure: 0.74, is_hot: true },
  { ticker: "META", strike: 520, option_type: "call", expiry: "2025-01-17", volume: 15200, open_interest: 6100,  relative_ratio: 3.8, dollar_value: 2_400_000, buy_pressure: 0.67, is_hot: false },
  { ticker: "AMZN", strike: 200, option_type: "put",  expiry: "2024-12-20", volume: 12800, open_interest: 4200,  relative_ratio: 4.1, dollar_value: 760_000,   buy_pressure: 0.28, is_hot: false },
  { ticker: "QQQ",  strike: 430, option_type: "call", expiry: "2024-12-27", volume: 11100, open_interest: 31800, relative_ratio: 2.4, dollar_value: 1_900_000, buy_pressure: 0.59, is_hot: false },
  { ticker: "MSFT", strike: 420, option_type: "call", expiry: "2025-01-17", volume: 9800,  open_interest: 3700,  relative_ratio: 3.3, dollar_value: 1_100_000, buy_pressure: 0.71, is_hot: false },
];

const MOCK_EARNINGS: EarningsEntry[] = [
  { ticker: "AAPL",  earnings_date: "2025-01-30", days_until: 3,  implied_move_pct: 4.2,  is_cheap_straddle: true  },
  { ticker: "NVDA",  earnings_date: "2025-02-05", days_until: 9,  implied_move_pct: 9.8,  is_cheap_straddle: false },
  { ticker: "MSFT",  earnings_date: "2025-01-29", days_until: 2,  implied_move_pct: 3.6,  is_cheap_straddle: true  },
  { ticker: "TSLA",  earnings_date: "2025-01-29", days_until: 2,  implied_move_pct: 7.4,  is_cheap_straddle: false },
  { ticker: "META",  earnings_date: "2025-02-05", days_until: 9,  implied_move_pct: 5.8,  is_cheap_straddle: true  },
  { ticker: "AMZN",  earnings_date: "2025-02-06", days_until: 10, implied_move_pct: 6.2,  is_cheap_straddle: false },
  { ticker: "GOOGL", earnings_date: "2025-02-04", days_until: 8,  implied_move_pct: 4.9,  is_cheap_straddle: true  },
  { ticker: "AMD",   earnings_date: "2025-02-04", days_until: 8,  implied_move_pct: 8.1,  is_cheap_straddle: false },
  { ticker: "NFLX",  earnings_date: "2025-01-21", days_until: 1,  implied_move_pct: 11.2, is_cheap_straddle: false },
  { ticker: "ORCL",  earnings_date: "2025-03-11", days_until: 43, implied_move_pct: 3.1,  is_cheap_straddle: true  },
];

function buildVolMock(ticker: string): VolLabData {
  const base = ticker === "NVDA" ? 0.62 : ticker === "TSLA" ? 0.71 : ticker === "SPY" ? 0.18 : 0.28;
  const ivRank = ticker === "NVDA" ? 78 : ticker === "TSLA" ? 65 : ticker === "SPY" ? 42 : 55;
  const hv30 = base * 0.85;

  const strikes = [80, 85, 90, 95, 100, 105, 110, 115, 120].map((pct) => ({
    strike: Math.round(pct * 4),
    call_iv: base * (1 + (pct < 100 ? (100 - pct) * 0.003 : (pct - 100) * 0.002)),
    put_iv:  base * (1 + (pct < 100 ? (100 - pct) * 0.005 : (pct - 100) * 0.001)),
  }));

  const term = ["Jan", "Feb", "Mar", "Jun", "Sep", "Dec"].map((m, i) => ({
    expiry: m,
    atm_iv: base * (1 + i * 0.025),
  }));

  const now = new Date();
  const iv_history = Array.from({ length: 60 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (59 - i));
    return {
      date: d.toISOString().slice(0, 10),
      iv: base * (0.8 + Math.sin(i / 8) * 0.15 + Math.random() * 0.05),
      hv_30d: hv30 * (0.9 + Math.sin(i / 12) * 0.1 + Math.random() * 0.03),
    };
  });

  return {
    ticker,
    current_iv: base,
    iv_rank: ivRank,
    hv_10d: hv30 * 0.95,
    hv_30d: hv30,
    hv_60d: hv30 * 1.05,
    iv_hv_spread: base - hv30,
    skew: strikes,
    term_structure: term,
    iv_history,
  };
}

const MOCK_MACRO: MacroData = {
  vix: 18.4,
  spy: 592.7,
  risk_free_rate: 0.0525,
};

// ── API functions ────────────────────────────────────────────────────────────

export const terminalApi = {
  flow:      ()              => terminalGet<FlowAnomaly[]>("/api/flow",                MOCK_FLOW),
  earnings:  ()              => terminalGet<EarningsEntry[]>("/api/earnings",           MOCK_EARNINGS),
  volatility: (ticker: string) => terminalGet<VolLabData>(`/api/volatility/${ticker}`, buildVolMock(ticker)),
  macro:     ()              => terminalGet<MacroData>("/api/macro",                   MOCK_MACRO),
};
