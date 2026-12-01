"""
AI-detected pattern summary service.
Analyzes journal entries with LLM to surface behavioral patterns.
Cached per user, 24h TTL. Runs as Celery background task.
"""
from __future__ import annotations
import json
from datetime import datetime, timezone
from typing import Any
from sqlmodel import Session, select
from app.models.journal import JournalEntry
from app.models.ai_pattern import AIPatternSummary
import uuid

MAX_ENTRIES_TO_ANALYZE = 30
CACHE_TTL_HOURS = 24

def needs_refresh(summary: AIPatternSummary | None) -> bool:
    if summary is None:
        return True
    if summary.status in ("idle", "failed"):
        return True
    age_hours = (datetime.now(timezone.utc) - summary.generated_at.replace(tzinfo=timezone.utc)).total_seconds() / 3600
    return age_hours >= CACHE_TTL_HOURS

async def generate_pattern_summary(user_id: uuid.UUID, db: Session) -> AIPatternSummary:
    """
    Pull recent journal entries and generate LLM pattern analysis.
    Updates the AIPatternSummary row for the user.
    """
    # Get or create summary row
    summary = db.exec(
        select(AIPatternSummary).where(AIPatternSummary.user_id == user_id)
    ).first()
    if not summary:
        summary = AIPatternSummary(user_id=user_id)
        db.add(summary)

    summary.status = "generating"
    db.commit()

    # Fetch recent closed trades
    entries = db.exec(
        select(JournalEntry)
        .where(JournalEntry.user_id == user_id)
        .where(JournalEntry.outcome.isnot(None))
        .order_by(JournalEntry.entry_date.desc())
        .limit(MAX_ENTRIES_TO_ANALYZE)
    ).all()

    if len(entries) < 3:
        summary.status = "failed"
        summary.pattern_text = "Not enough closed trades to analyze. Log at least 3 trades with outcomes."
        db.commit()
        return summary

    # Build deterministic stats first (no LLM needed)
    stats = _compute_stats(entries)

    # Build LLM prompt
    try:
        from app.services.explanation.engine import _get_client
        from app.core.config import settings
        client = None
        try:
            client = _get_client()
        except Exception:
            client = None

        if client:
            prompt = _build_pattern_prompt(entries, stats)
            response = client.messages.create(
                model="claude-sonnet-4-5",
                max_tokens=1000,
                messages=[{"role": "user", "content": prompt}],
            )
            raw_text = response.content[0].text
            patterns_json = _parse_llm_response(raw_text, stats)
            pattern_text = raw_text
        else:
            patterns_json = _template_patterns(stats)
            pattern_text = _template_pattern_text(stats)
    except Exception:
        patterns_json = _template_patterns(stats)
        pattern_text = _template_pattern_text(stats)

    summary.entries_analyzed = len(entries)
    summary.pattern_text = pattern_text
    summary.patterns_json = patterns_json
    summary.generated_at = datetime.utcnow()
    summary.status = "ready"
    db.commit()
    db.refresh(summary)
    return summary

def _compute_stats(entries: list[JournalEntry]) -> dict[str, Any]:
    wins = [e for e in entries if e.outcome == "win"]
    losses = [e for e in entries if e.outcome == "loss"]
    total = len(entries)
    win_rate = len(wins) / total if total else 0

    # Win rate by strategy
    strategy_stats: dict[str, dict] = {}
    for e in entries:
        strat = e.strategy_type or "unknown"
        if strat not in strategy_stats:
            strategy_stats[strat] = {"wins": 0, "total": 0, "pnl": 0.0}
        strategy_stats[strat]["total"] += 1
        if e.outcome == "win":
            strategy_stats[strat]["wins"] += 1
        strategy_stats[strat]["pnl"] += e.pnl_usd or 0

    strategy_ranking = sorted(
        [{"strategy": k, "win_rate": v["wins"]/v["total"], "total": v["total"], "avg_pnl": v["pnl"]/v["total"]}
         for k, v in strategy_stats.items() if v["total"] >= 2],
        key=lambda x: x["win_rate"], reverse=True
    )

    # Win rate by emotion
    emotion_stats: dict[str, dict] = {}
    for e in entries:
        if e.emotion_tag:
            if e.emotion_tag not in emotion_stats:
                emotion_stats[e.emotion_tag] = {"wins": 0, "total": 0}
            emotion_stats[e.emotion_tag]["total"] += 1
            if e.outcome == "win":
                emotion_stats[e.emotion_tag]["wins"] += 1
    emotion_win_rates = {k: round(v["wins"]/v["total"], 2) for k, v in emotion_stats.items() if v["total"] >= 2}

    # Hold duration analysis
    hold_days = [e.hold_duration_days for e in entries if e.hold_duration_days is not None]
    win_hold_days = [e.hold_duration_days for e in wins if e.hold_duration_days is not None]
    loss_hold_days = [e.hold_duration_days for e in losses if e.hold_duration_days is not None]

    avg_hold = sum(hold_days)/len(hold_days) if hold_days else None
    avg_win_hold = sum(win_hold_days)/len(win_hold_days) if win_hold_days else None
    avg_loss_hold = sum(loss_hold_days)/len(loss_hold_days) if loss_hold_days else None

    # Would-take-again patterns
    wta_yes = [e for e in entries if e.would_take_again is True]

    return {
        "total": total,
        "win_rate": round(win_rate, 3),
        "wins": len(wins),
        "losses": len(losses),
        "strategy_ranking": strategy_ranking,
        "emotion_win_rates": emotion_win_rates,
        "avg_hold_days": round(avg_hold, 1) if avg_hold else None,
        "avg_win_hold_days": round(avg_win_hold, 1) if avg_win_hold else None,
        "avg_loss_hold_days": round(avg_loss_hold, 1) if avg_loss_hold else None,
        "would_take_again_wins": len([e for e in wta_yes if e.outcome == "win"]) / len(wta_yes) if wta_yes else None,
        "total_pnl": sum(e.pnl_usd or 0 for e in entries),
    }

def _build_pattern_prompt(entries: list[JournalEntry], stats: dict) -> str:
    # Summarize entries for context
    entry_summaries = []
    for e in entries[:20]:
        entry_summaries.append(
            f"- {e.symbol} | {e.strategy_type or 'unknown'} | {e.outcome} | "
            f"PnL: ${e.pnl_usd or 0:.0f} | Hold: {e.hold_duration_days or '?'}d | "
            f"Emotion: {e.emotion_tag or 'not tagged'} | "
            f"Lessons: {(e.lessons_learned or '')[:80]}"
        )
    entries_text = "\n".join(entry_summaries)
    return f"""You are analyzing a trader's journal to identify behavioral and performance patterns.
Be direct, specific, and honest. Identify patterns based only on the data provided.

TRADE HISTORY ({stats['total']} trades, {stats['win_rate']*100:.0f}% win rate):
{entries_text}

KEY STATS:
- Win rate: {stats['win_rate']*100:.0f}%
- Avg hold: {stats.get('avg_hold_days', 'N/A')} days (wins: {stats.get('avg_win_hold_days', 'N/A')}d, losses: {stats.get('avg_loss_hold_days', 'N/A')}d)
- Emotion win rates: {stats.get('emotion_win_rates', {})}
- Best strategies: {[s['strategy'] for s in stats.get('strategy_ranking', [])[:2]]}

Respond with a JSON object with these exact keys:
{{
  "strengths": ["3-4 specific strengths based on the data"],
  "weaknesses": ["3-4 specific weaknesses or patterns to fix"],
  "best_setup": "1-2 sentence description of trader's strongest setup pattern",
  "worst_setup": "1-2 sentence description of their most damaging pattern",
  "emotion_impact": "1-2 sentence analysis of how emotional state affects performance",
  "suggested_adjustments": ["3-4 specific, actionable adjustments"],
  "insight": "2-3 sentence overall insight about this trader's edge and blind spots"
}}"""

def _parse_llm_response(text: str, stats: dict) -> dict:
    try:
        start = text.find("{")
        end = text.rfind("}") + 1
        if start >= 0 and end > start:
            return json.loads(text[start:end])
    except Exception:
        pass
    return _template_patterns(stats)

def _template_patterns(stats: dict) -> dict:
    """Deterministic fallback if LLM unavailable."""
    strengths = []
    weaknesses = []
    suggestions = []

    if stats["win_rate"] >= 0.60:
        strengths.append(f"Strong overall win rate of {stats['win_rate']*100:.0f}%")
    else:
        weaknesses.append(f"Below-average win rate of {stats['win_rate']*100:.0f}% — review entry criteria")

    if stats.get("strategy_ranking"):
        best = stats["strategy_ranking"][0]
        strengths.append(f"{best['strategy'].replace('_',' ').title()} shows highest win rate at {best['win_rate']*100:.0f}%")
        if len(stats["strategy_ranking"]) > 1:
            worst = stats["strategy_ranking"][-1]
            weaknesses.append(f"{worst['strategy'].replace('_',' ').title()} underperforms — consider avoiding it")

    avg_win_hold = stats.get("avg_win_hold_days")
    avg_loss_hold = stats.get("avg_loss_hold_days")
    if avg_win_hold and avg_loss_hold:
        if avg_loss_hold > avg_win_hold:
            weaknesses.append("Losses held longer than wins — possible difficulty cutting losers")
            suggestions.append("Set a hard stop-loss rule: exit any position down more than 50% of max loss")

    suggestions.append("Focus on your top 2 strategies where win rate is highest")
    suggestions.append("Track emotion tag consistently — trades with 'calm' emotion historically outperform")

    return {
        "strengths": strengths or ["Consistent trade logging — great foundation for improvement"],
        "weaknesses": weaknesses or ["Not enough data yet to identify weaknesses"],
        "best_setup": stats["strategy_ranking"][0]["strategy"].replace("_"," ").title() if stats.get("strategy_ranking") else "Insufficient data",
        "worst_setup": stats["strategy_ranking"][-1]["strategy"].replace("_"," ").title() if stats.get("strategy_ranking") and len(stats["strategy_ranking"])>1 else "Insufficient data",
        "emotion_impact": "Insufficient emotion data" if not stats.get("emotion_win_rates") else f"Emotion patterns detected: {stats['emotion_win_rates']}",
        "suggested_adjustments": suggestions,
        "insight": f"Based on {stats['total']} trades with a {stats['win_rate']*100:.0f}% win rate. More data will improve pattern accuracy.",
    }

def _template_pattern_text(stats: dict) -> str:
    patterns = _template_patterns(stats)
    return (
        f"Based on your last {stats['total']} trades:\n\n"
        f"**Strengths:** {'; '.join(patterns['strengths'])}\n\n"
        f"**Areas to Improve:** {'; '.join(patterns['weaknesses'])}\n\n"
        f"**Suggested Adjustments:** {'; '.join(patterns['suggested_adjustments'])}\n\n"
        f"**Key Insight:** {patterns['insight']}"
    )
