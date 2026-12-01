"""
Explanation Engine
==================
LLM-powered explanation layer. This module ONLY generates human-readable
explanations for pre-computed deterministic scores. It does NOT make
scoring or sizing decisions.

All LLM calls are structured to produce machine-readable JSON, so the
frontend can render factor-by-factor breakdowns.
"""

from __future__ import annotations

import json
import logging
from typing import Any

import anthropic
from tenacity import retry, stop_after_attempt, wait_exponential

from app.core.config import settings
from app.services.scoring.engine import ScoringResult

logger = logging.getLogger(__name__)

_client: anthropic.Anthropic | None = None


def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        _client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    return _client


EXPLANATION_SCHEMA = {
    "bullish_factors": ["str — each bullish signal observed"],
    "bearish_factors": ["str — each bearish signal observed"],
    "risks": ["str — key risks to the trade"],
    "strategy_rationale": "str — why this strategy fits the setup",
    "sizing_rationale": "str — why this size was recommended",
    "comparable_setups": ["str — historical or pattern-based analogues"],
    "summary": "str — 2-3 sentence executive summary",
}

REVIEW_SCHEMA = {
    "strengths": ["str"],
    "weaknesses": ["str"],
    "pattern_match": "str — what pattern does this resemble",
    "suggestions": ["str — what could have been done differently"],
    "overall_score": "int 0-100",
    "review_text": "str — 3-5 sentence narrative review",
}


def _build_explanation_prompt(result: ScoringResult, snapshot: dict[str, Any]) -> str:
    factor_text = "\n".join(
        f"  - {f.factor_name}: {f.normalized_score:.1f}/100 [{f.label}] — {f.detail}"
        for f in result.factors
    )

    return f"""You are a professional options trading analyst. Analyze this options trade setup and produce a structured explanation.

SYMBOL: {result.symbol}
DIRECTION: {result.direction}
STRATEGY: {result.strategy_type.replace('_', ' ').title()}
CONFIDENCE SCORE: {result.confidence_score:.1f}/100
SIZE RECOMMENDATION: {result.size_pct:.1f}% of account

FACTOR SCORES (computed deterministically):
{factor_text}

MARKET DATA:
- Price: {snapshot.get('price', 'N/A')}
- IV Rank: {snapshot.get('iv_rank', 'N/A')}
- IV Current: {snapshot.get('iv_current', 'N/A')}
- HV 20d: {snapshot.get('hv_20d', 'N/A')}
- Days to Earnings: {snapshot.get('days_to_earnings', 'N/A')}
- Sector: {snapshot.get('sector', 'N/A')}

TARGET: {result.target_price}
INVALIDATION: {result.invalidation_price}

Respond with a JSON object matching this exact schema:
{json.dumps(EXPLANATION_SCHEMA, indent=2)}

Rules:
- bullish_factors: list the top signals supporting a trade in the {result.direction} direction
- bearish_factors: list signals that argue against or add risk
- Be specific — reference actual numbers from the factor scores
- strategy_rationale: explain why {result.strategy_type} fits the IV/technical setup
- sizing_rationale: explain why {result.size_pct:.1f}% is appropriate given the risk profile
- Keep summary to 2-3 sentences, professional tone
- Do NOT invent data not provided above"""


def _build_journal_review_prompt(entry: dict[str, Any]) -> str:
    return f"""You are a senior trading coach reviewing a completed options trade journal entry.

TRADE DETAILS:
Symbol: {entry.get('symbol')}
Strategy: {entry.get('strategy_type', 'N/A')}
Setup Family: {entry.get('setup_family', 'N/A')}

PRE-TRADE:
Thesis: {entry.get('thesis', 'N/A')}
Planned Structure: {entry.get('planned_structure', 'N/A')}
Planned Entry: {entry.get('planned_entry_price', 'N/A')}
Max Loss Budget: {entry.get('planned_max_loss', 'N/A')}

EXECUTION:
Actual Entry: {entry.get('actual_entry_price', 'N/A')}
Slippage: {entry.get('slippage', 'N/A')}

OUTCOME:
Result: {entry.get('outcome', 'N/A')}
P&L: ${entry.get('pnl_usd', 'N/A')} ({entry.get('pnl_pct', 'N/A')}%)
Hold Duration: {entry.get('hold_duration_days', 'N/A')} days

TRADER NOTES:
{entry.get('user_notes', 'None provided')}

What went right: {entry.get('what_went_right', 'N/A')}
What went wrong: {entry.get('what_went_wrong', 'N/A')}

Respond with a JSON object matching this exact schema:
{json.dumps(REVIEW_SCHEMA, indent=2)}

Rules:
- Be honest and constructive. Praise what worked, critique what didn't.
- Pattern_match: identify what type of trade setup this resembles
- Suggestions should be actionable and specific
- overall_score: 0=disaster, 50=break even process-wise, 100=perfect execution
- Keep review_text professional and coaching-oriented"""


@retry(stop=stop_after_attempt(1), wait=wait_exponential(multiplier=0.5, min=0.5, max=1))
async def generate_recommendation_explanation(
    result: ScoringResult,
    snapshot: dict[str, Any],
) -> dict[str, Any]:
    """
    Generate explanation JSON for a recommendation.
    Falls back to template-based explanation if LLM fails.
    """
    if not settings.ENABLE_LLM_EXPLANATIONS or not settings.ANTHROPIC_API_KEY or settings.ANTHROPIC_API_KEY.startswith("sk-ant-..."):
        return _template_explanation(result)

    try:
        client = _get_client()
        prompt = _build_explanation_prompt(result, snapshot)

        message = client.messages.create(
            model="claude-3-5-sonnet-20240620",
            max_tokens=1024,
            messages=[{"role": "user", "content": prompt}],
        )

        content = message.content[0].text
        # Strip markdown code fences if present
        if content.startswith("```"):
            content = content.split("```")[1]
            if content.startswith("json"):
                content = content[4:]

        explanation = json.loads(content.strip())
        return explanation

    except Exception as e:
        logger.warning(f"LLM explanation failed for {result.symbol}: {e}, using template")
        return _template_explanation(result)


@retry(stop=stop_after_attempt(1), wait=wait_exponential(multiplier=0.5, min=0.5, max=1))
async def generate_journal_review(entry: dict[str, Any]) -> dict[str, Any]:
    """Generate AI review for a completed journal entry."""
    if not settings.ENABLE_LLM_EXPLANATIONS or not settings.ANTHROPIC_API_KEY or settings.ANTHROPIC_API_KEY.startswith("sk-ant-..."):
        return _template_journal_review(entry)

    try:
        client = _get_client()
        prompt = _build_journal_review_prompt(entry)

        message = client.messages.create(
            model="claude-3-5-sonnet-20240620",
            max_tokens=1024,
            messages=[{"role": "user", "content": prompt}],
        )

        content = message.content[0].text
        if content.startswith("```"):
            content = content.split("```")[1]
            if content.startswith("json"):
                content = content[4:]

        return json.loads(content.strip())

    except Exception as e:
        logger.warning(f"LLM journal review failed: {e}")
        return _template_journal_review(entry)


def _template_explanation(result: ScoringResult) -> dict[str, Any]:
    """Deterministic template fallback when LLM is unavailable."""
    bullish = []
    bearish = []
    risks = []

    for f in result.factors:
        if f.direction == "bullish" and f.normalized_score >= 60:
            bullish.append(f"{f.label}: {f.detail}")
        elif f.direction == "bearish" and f.normalized_score >= 60:
            bearish.append(f"{f.label}: {f.detail}")
        if f.normalized_score < 35:
            risks.append(f"Weak {f.factor_name}: {f.detail}")

    return {
        "bullish_factors": bullish,
        "bearish_factors": bearish,
        "risks": risks or ["Validate position sizing before execution"],
        "strategy_rationale": f"{result.strategy_type.replace('_', ' ').title()} selected based on IV rank {result.iv_score:.0f}/100 and {result.direction} technical bias.",
        "sizing_rationale": f"{result.size_pct:.1f}% position size based on confidence score {result.confidence_score:.0f}/100 with risk adjustments applied.",
        "comparable_setups": [],
        "summary": (
            f"{result.symbol} shows a {result.direction} setup with confidence score "
            f"{result.confidence_score:.0f}/100. Recommended strategy: "
            f"{result.strategy_type.replace('_', ' ')} at {result.size_pct:.1f}% position size."
        ),
    }


def _template_journal_review(entry: dict[str, Any]) -> dict[str, Any]:
    outcome = entry.get("outcome", "unknown")
    pnl = entry.get("pnl_usd", 0) or 0

    return {
        "strengths": ["Trade was documented with a clear thesis"],
        "weaknesses": ["Consider adding more detail to post-trade reflection"],
        "pattern_match": entry.get("setup_family") or "Unclassified setup",
        "suggestions": ["Add more granular execution notes on next trade"],
        "overall_score": 60 if outcome == "win" else 40,
        "review_text": (
            f"Trade resulted in a {outcome} with P&L ${pnl:.2f}. "
            "Complete the reflection fields to enable AI pattern analysis."
        ),
    }
