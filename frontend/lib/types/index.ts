// ─── Auth ────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  risk_tolerance: "conservative" | "moderate" | "aggressive";
  account_size_usd: number | null;
  max_position_pct: number;
  is_verified: boolean;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

// ─── Market ──────────────────────────────────────────────────────────────────

export interface MarketSnapshot {
  symbol: string;
  price: number;
  iv_rank: number | null;
  iv_current: number | null;
  hv_20d: number | null;
  expected_move_pct_1m: number | null;
  days_to_earnings: number | null;
  sector: string | null;
  technicals: Record<string, number> | null;
  source: string;
}

// ─── Recommendations ─────────────────────────────────────────────────────────

export type Direction = "bullish" | "bearish" | "neutral";

export type StrategyType =
  | "bull_put_spread"
  | "bear_call_spread"
  | "iron_condor"
  | "bull_call_spread"
  | "bear_put_spread"
  | "long_straddle"
  | "short_strangle"
  | "covered_call"
  | "cash_secured_put"
  | "long_call"
  | "long_put";

export interface FactorScore {
  factor_name: string;
  raw_value: number | null;
  normalized_score: number | null;
  weight: number | null;
  weighted_score: number | null;
  direction: string | null;
  label: string | null;
  detail: string | null;
}

export interface ExplanationJson {
  bullish_factors: string[];
  bearish_factors: string[];
  risks: string[];
  strategy_rationale: string;
  sizing_rationale: string;
  comparable_setups: string[];
  summary: string;
}

export interface Recommendation {
  id: string;
  symbol: string;
  created_at: string;
  direction: Direction;
  strategy_type: StrategyType;
  confidence_score: number;
  iv_score: number;
  liquidity_score: number;
  technical_score: number;
  event_risk_score: number;
  portfolio_conflict_score: number;
  hv_iv_score: number;
  target_price: number | null;
  invalidation_price: number | null;
  expected_move_pct: number | null;
  size_pct: number;
  max_loss_usd: number | null;
  max_gain_usd: number | null;
  delta_impact: number | null;
  portfolio_impact_score: number | null;
  summary: string | null;
  explanation_json: ExplanationJson | null;
  status: string;
  engine_version: string | null;
  factor_scores: FactorScore[];
  previous_confidence_score: number | null;
  score_delta: number | null;
  custom_confidence_score: number | null;
  custom_profile_id: string | null;
}

export interface RecommendationListResponse {
  items: Recommendation[];
  total: number;
  page: number;
  page_size: number;
}

// ─── Portfolio ───────────────────────────────────────────────────────────────

export interface OptionLeg {
  option_type: "call" | "put";
  strike: number;
  expiry: string;
  quantity: number;
  direction: "long" | "short";
  entry_price: number;
  current_price?: number;
}

export interface Position {
  id: string;
  symbol: string;
  is_paper: boolean;
  legs: OptionLeg[] | null;
  delta: number | null;
  gamma: number | null;
  theta: number | null;
  vega: number | null;
  entry_cost_basis: number | null;
  current_value: number | null;
  unrealized_pnl: number | null;
  unrealized_pnl_pct: number | null;
  max_profit: number | null;
  max_loss: number | null;
  breakeven_prices: number[] | null;
  days_in_trade: number | null;
  status: string;
  opened_at: string;
  expiry_date: string | null;
}

export interface GreeksBySymbol {
  symbol: string;
  sector: string | null;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  weight_pct: number;
}

export interface RiskFlag {
  flag_type: string;
  severity: "low" | "medium" | "high" | "critical";
  symbol: string | null;
  message: string;
  suggested_action: string | null;
}

export interface ScenarioResult {
  scenario_name: string;
  price_change_pct: number;
  iv_change_pct: number;
  estimated_pnl: number;
  estimated_pnl_pct: number;
}

export interface PortfolioSummary {
  total_delta: number;
  total_gamma: number;
  total_theta: number;
  total_vega: number;
  total_value: number;
  total_unrealized_pnl: number;
  total_unrealized_pnl_pct: number;
  max_loss_estimate: number;
  portfolio_beta: number | null;
  concentration_score: number;
  greeks_by_symbol: GreeksBySymbol[];
  risk_flags: RiskFlag[];
  scenarios: ScenarioResult[];
  expirations_this_week: number;
  expirations_next_week: number;
  positions_count: number;
}

// ─── Journal ─────────────────────────────────────────────────────────────────

export type TradeOutcome = "win" | "loss" | "scratch" | "open" | "expired";
export type EmotionTag =
  | "calm"
  | "confident"
  | "anxious"
  | "fomo"
  | "revenge"
  | "overconfident";

export interface AIReviewJson {
  strengths: string[];
  weaknesses: string[];
  pattern_match: string;
  suggestions: string[];
  overall_score: number;
  review_text: string;
}

export interface JournalEntry {
  id: string;
  symbol: string;
  strategy_type: string | null;
  setup_family: string | null;
  position_id: string | null;
  recommendation_id: string | null;
  thesis: string | null;
  planned_structure: string | null;
  planned_entry_price: number | null;
  planned_size: number | null;
  planned_max_loss: number | null;
  planned_profit_target: number | null;
  actual_entry_price: number | null;
  actual_size: number | null;
  slippage: number | null;
  execution_notes: string | null;
  outcome: TradeOutcome | null;
  pnl_usd: number | null;
  pnl_pct: number | null;
  hold_duration_days: number | null;
  user_notes: string | null;
  lessons_learned: string | null;
  what_went_right: string | null;
  what_went_wrong: string | null;
  would_take_again: boolean | null;
  ai_review: string | null;
  ai_review_json: AIReviewJson | null;
  ai_reviewed_at: string | null;
  tags: string[] | null;
  emotion_tag: EmotionTag | null;
  entry_date: string;
  created_at: string;
  updated_at: string;
}

export interface JournalStats {
  total_trades: number;
  win_rate: number;
  avg_pnl_usd: number;
  avg_pnl_pct: number;
  total_pnl_usd: number;
  best_trade_pnl: number | null;
  worst_trade_pnl: number | null;
  avg_hold_days: number | null;
  most_common_setup: string | null;
  win_rate_by_strategy: Record<string, number>;
  pnl_by_month: Array<{ month: string; pnl: number }>;
}

// ─── Watchlist ───────────────────────────────────────────────────────────────

export interface Watchlist {
  id: string;
  name: string;
  description: string | null;
  is_default: boolean;
  symbols: string[];
  created_at: string;
}

// ─── UI Utilities ────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

// ─── Score Profiles ───────────────────────────────────────────────────────────

export interface FactorWeights {
  iv_score: number;
  hv_iv_score: number;
  technical_score: number;
  liquidity_score: number;
  event_risk_score: number;
  portfolio_conflict_score: number;
}

export interface WeightProfile {
  id: string;
  name: string;
  weights: FactorWeights;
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
  weights_used: FactorWeights;
  profile_name: string | null;
}

// ─── What-If ─────────────────────────────────────────────────────────────────

export interface WhatIfResponse {
  baseline_confidence: number;
  what_if_confidence: number;
  confidence_delta: number;
  adjusted_price: number;
  adjusted_iv: number;
  adjusted_iv_rank: number;
  dte_days: number;
  factor_scores: Record<string, number>;
  baseline_factor_scores: Record<string, number>;
  factor_deltas: Record<string, number>;
  adjusted_max_loss: number | null;
  adjusted_max_gain: number | null;
}

export interface SimilarTrade {
  entry_id: string;
  symbol: string;
  strategy_type: string | null;
  outcome: string | null;
  pnl_usd: number | null;
  pnl_pct: number | null;
  similarity_score: number;
  similarity_reasons: string[];
  entry_date: string;
  hold_duration_days: number | null;
  thesis: string | null;
}

// ─── Portfolio Intelligence ───────────────────────────────────────────────────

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

// ─── AI Patterns ─────────────────────────────────────────────────────────────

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

// ─── CSV Import ───────────────────────────────────────────────────────────────

export interface ImportJob {
  job_id: string;
  status: "pending" | "processing" | "completed" | "failed";
  broker_format: string | null;
  rows_total: number;
  rows_imported: number;
  rows_failed: number;
  error_message: string | null;
  import_summary: Record<string, unknown>;
  created_at: string;
  completed_at: string | null;
}

// ─── Recommendation extensions ────────────────────────────────────────────────

// Extend the existing Recommendation interface (add these fields):
// These are additions to the Recommendation interface in the existing types
export interface RecommendationPhase2 {
  previous_confidence_score: number | null;
  score_delta: number | null;
  custom_confidence_score: number | null;
  custom_profile_id: string | null;
}
