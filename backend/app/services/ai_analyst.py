"""
AI Analyst: builds structured context, calls Gemini API, returns
Answer/Evidence/Interpretation/Caveat formatted response.
Falls back to rule-based answers if no API key.
"""
import json
import numpy as np
import pandas as pd
from typing import Dict, Any, Optional
from app.config import GEMINI_API_KEY
from app.services import analytics_engine as ae


def _safe(x):
    if x is None or (isinstance(x, float) and np.isnan(x)):
        return None
    return x


def build_context(question: str, integrated_df: pd.DataFrame,
                  training_results: Optional[Dict] = None,
                  crop: str = None, state: str = None) -> Dict[str, Any]:
    """Build structured analytics context for the LLM."""
    ctx: Dict[str, Any] = {"question": question}

    # KPIs
    ctx["kpis"] = ae.overview_kpis(integrated_df)

    # Crop info
    if crop:
        ctx["crop_profile"] = ae.crop_profile(integrated_df, crop)
    else:
        ctx["top_crops_by_yield"] = ae.top_crops(integrated_df, n=5)

    # State info
    if state:
        ctx["state_profile"] = ae.state_profile(integrated_df, state, crop=crop)
    else:
        ctx["top_states_by_yield"] = ae.top_states(integrated_df, n=5)

    # Correlations
    ctx["weather_correlations"] = ae.weather_yield_correlation(integrated_df, crop=crop, state=state)
    ctx["soil_correlations"] = ae.soil_yield_correlation(integrated_df, crop=crop)

    # Model performance
    if training_results:
        leaderboard = training_results.get("leaderboard", [])
        best_name = training_results.get("best_model_name")
        best = next((m for m in leaderboard if m.get("name") == best_name), None)
        ctx["model"] = {
            "best_model": best_name,
            "test_metrics": best.get("test_metrics") if best else None,
            "val_metrics": best.get("val_metrics") if best else None,
        }

    # Insights
    ctx["insights"] = ae.generate_insights(integrated_df, crop=crop, state=state)

    return ctx


FALLBACK_SYSTEM = """You are AgriIntelligence AI, an agricultural data analyst.
You MUST only use the structured data context provided. Do NOT invent statistics.
If data is missing, say so clearly.
Format your response as:
**Answer**: [direct answer]
**Evidence**: [specific numbers from context]
**Interpretation**: [meaning of the data]
**Caveat**: [limitations or uncertainty]
"""


def ask(question: str, integrated_df: pd.DataFrame,
        training_results: Optional[Dict] = None,
        crop: str = None, state: str = None) -> Dict[str, Any]:

    context = build_context(question, integrated_df, training_results, crop, state)

    # Convert context to string for LLM
    context_str = json.dumps(context, indent=2, default=str)[:8000]  # token limit

    if GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=GEMINI_API_KEY)
            model = genai.GenerativeModel("gemini-1.5-flash")
            prompt = f"""{FALLBACK_SYSTEM}

VERIFIED DATA CONTEXT (from actual datasets - do NOT contradict these numbers):
{context_str}

USER QUESTION: {question}

Respond using ONLY the data context above. Use exact numbers from the context.
If the context doesn't have enough information, say so clearly.
Always include a Caveat about data limitations."""
            response = model.generate_content(prompt)
            answer_text = response.text
            return {
                "answer": answer_text,
                "context_used": {
                    "crop": crop,
                    "state": state,
                    "data_points": len(integrated_df),
                },
                "source": "gemini-1.5-flash",
                "raw_context": context,
            }
        except Exception as e:
            # Fall through to rule-based
            pass

    # Rule-based fallback
    answer = _rule_based_answer(question, context, integrated_df, crop, state)
    return {
        "answer": answer,
        "context_used": {"crop": crop, "state": state},
        "source": "rule-based (no Gemini API key configured)",
        "raw_context": context,
    }


def _rule_based_answer(question: str, context: Dict, df: pd.DataFrame,
                        crop: str, state: str) -> str:
    q = question.lower()
    lines = []

    if any(w in q for w in ["highest yield", "best crop", "top crop"]):
        top = context.get("top_crops_by_yield") or []
        if top:
            sc = f"{state}'s " if state else ""
            lines.append(f"**Answer**: The highest yielding crop{' for ' + state if state else ''} is **{top[0]['crop']}** with an average yield of {top[0]['value']}.")
            lines.append(f"**Evidence**: Top 5 crops by average yield: " + ", ".join(f"{c['crop']} ({c['value']})" for c in top[:5]))

    if any(w in q for w in ["rainfall", "rain", "climate", "weather"]):
        weather = context.get("weather_correlations", {})
        rain = weather.get("Weather_Rainfall_mm", {})
        if rain:
            lines.append(f"**Answer**: Rainfall shows a Pearson correlation of {rain.get('pearson_r')} with yield (n={rain.get('n')} observations).")
            lines.append(f"**Caveat**: {rain.get('caution', 'Correlation ≠ Causation.')}")

    if any(w in q for w in ["soil", "ph", "nitrogen", "phosphorus", "potassium"]):
        soil = context.get("soil_correlations", {})
        ph = soil.get("Soil_pH", {})
        if ph:
            lines.append(f"**Answer**: Soil pH shows a Pearson correlation of {ph.get('pearson_r')} with yield.")
        if state:
            prof = context.get("state_profile", {})
            lines.append(f"**Evidence**: {state} soil — N: {prof.get('soil_N')}, P: {prof.get('soil_P')}, K: {prof.get('soil_K')}, pH: {prof.get('soil_pH')}")

    if any(w in q for w in ["volatile", "stable", "stability", "risk"]):
        if crop and state:
            prof = context.get("crop_profile", {})
            cv = prof.get("cv_yield")
            lines.append(f"**Answer**: {crop} has a coefficient of variation of {cv}% — {'high' if (cv or 0) > 30 else 'moderate' if (cv or 0) > 15 else 'low'} yield variability.")

    if not lines:
        kpis = context.get("kpis", {})
        lines.append(f"**Answer**: Based on the dataset ({kpis.get('total_records')} records from {kpis.get('year_range')}), I've analyzed your question but couldn't find a specific pre-computed answer. Please ask about crops, states, rainfall, soil, trends, or yield comparisons.")
        lines.append(f"**Evidence**: Best crop by yield: {kpis.get('best_crop_by_yield')}, Best state: {kpis.get('best_state_by_yield')}, Avg yield: {kpis.get('avg_yield')}")
        lines.append(f"**Caveat**: This is a rule-based response. Configure a Gemini API key for full natural language answers.")

    return "\n\n".join(lines)
