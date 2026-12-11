"""
Analytics Engine: computes all crop/state/soil/weather/input/trend statistics
from the integrated dataset. All values are dynamically calculated.
"""
import numpy as np
import pandas as pd
from typing import Dict, Any, List, Optional
from scipy import stats


def _safe_round(x, n=4):
    if x is None or (isinstance(x, float) and np.isnan(x)):
        return None
    return round(float(x), n)


def overview_kpis(df: pd.DataFrame) -> Dict[str, Any]:
    yield_col = "Yield"
    prod_col = "Production"
    crops = df["Crop"].dropna().unique()
    states = df["State"].dropna().unique()
    seasons = df["Season"].dropna().unique()
    years = df["Crop_Year"].dropna().unique()

    avg_yield = _safe_round(df[yield_col].mean(), 4)
    avg_prod = _safe_round(df[prod_col].mean() if prod_col in df.columns else None, 2)

    best_crop = df.groupby("Crop")[yield_col].mean().idxmax() if len(crops) else None
    best_state = df.groupby("State")[yield_col].mean().idxmax() if len(states) else None

    return {
        "total_records": len(df),
        "total_crops": int(len(crops)),
        "total_states": int(len(states)),
        "total_seasons": int(len(seasons)),
        "year_range": [int(years.min()), int(years.max())] if len(years) else [],
        "avg_yield": avg_yield,
        "avg_production": avg_prod,
        "best_crop_by_yield": best_crop,
        "best_state_by_yield": best_state,
    }


def top_crops(df: pd.DataFrame, n: int = 10, metric: str = "avg_yield") -> List[Dict]:
    g = df.groupby("Crop")["Yield"]
    if metric == "avg_yield":
        series = g.mean()
    elif metric == "total_production" and "Production" in df.columns:
        series = df.groupby("Crop")["Production"].sum()
    elif metric == "volatility":
        series = g.std()
    else:
        series = g.mean()
    result = series.dropna().sort_values(ascending=False).head(n)
    return [{"crop": k, "value": _safe_round(v, 4)} for k, v in result.items()]


def top_states(df: pd.DataFrame, n: int = 10, metric: str = "avg_yield") -> List[Dict]:
    g = df.groupby("State")["Yield"]
    if metric == "avg_yield":
        series = g.mean()
    elif metric == "total_production" and "Production" in df.columns:
        series = df.groupby("State")["Production"].sum()
    else:
        series = g.mean()
    result = series.dropna().sort_values(ascending=False).head(n)
    return [{"state": k, "value": _safe_round(v, 4)} for k, v in result.items()]


def yield_trend(df: pd.DataFrame, crop: str = None, state: str = None,
                season: str = None) -> List[Dict]:
    sub = df.copy()
    if crop:
        sub = sub[sub["Crop"] == crop]
    if state:
        sub = sub[sub["State"] == state]
    if season:
        sub = sub[sub["Season"] == season]
    if sub.empty:
        return []
    grouped = sub.groupby("Crop_Year").agg(
        avg_yield=("Yield", "mean"),
        total_production=("Production", "sum") if "Production" in sub.columns else ("Yield", "count"),
        avg_fertilizer=("Fertilizer", "mean"),
        avg_pesticide=("Pesticide", "mean"),
        avg_rainfall=("Weather_Rainfall_mm", "mean"),
        avg_temp=("Avg_Temperature_C", "mean"),
        avg_humidity=("Avg_Humidity_Percent", "mean"),
        n_records=("Yield", "count"),
    ).reset_index()
    grouped = grouped.sort_values("Crop_Year")
    # Rolling avg (3-year)
    grouped["rolling_avg_yield"] = grouped["avg_yield"].rolling(3, min_periods=1).mean()
    # YoY change
    grouped["yoy_yield_change"] = grouped["avg_yield"].diff()
    grouped["yoy_yield_pct"] = grouped["avg_yield"].pct_change() * 100
    records = grouped.replace({np.nan: None}).to_dict(orient="records")
    return [{k: _safe_round(v, 4) if isinstance(v, float) else v for k, v in r.items()} for r in records]


def crop_profile(df: pd.DataFrame, crop: str) -> Dict[str, Any]:
    sub = df[df["Crop"] == crop]
    if sub.empty:
        return {"error": f"No data for crop: {crop}"}
    y = sub["Yield"].dropna()
    best_states = sub.groupby("State")["Yield"].mean().sort_values(ascending=False).head(5)
    worst_states = sub.groupby("State")["Yield"].mean().sort_values().head(5)
    best_seasons = sub.groupby("Season")["Yield"].mean().sort_values(ascending=False)
    trend = yield_trend(df, crop=crop)
    return {
        "crop": crop,
        "avg_yield": _safe_round(y.mean()),
        "median_yield": _safe_round(y.median()),
        "max_yield": _safe_round(y.max()),
        "min_yield": _safe_round(y.min()),
        "std_yield": _safe_round(y.std()),
        "cv_yield": _safe_round(y.std() / y.mean() * 100 if y.mean() else None),
        "total_records": len(sub),
        "total_states": int(sub["State"].nunique()),
        "best_states": [{"state": k, "avg_yield": _safe_round(v)} for k, v in best_states.items()],
        "worst_states": [{"state": k, "avg_yield": _safe_round(v)} for k, v in worst_states.items()],
        "best_seasons": [{"season": k, "avg_yield": _safe_round(v)} for k, v in best_seasons.items()],
        "avg_fertilizer": _safe_round(sub["Fertilizer"].mean()),
        "avg_pesticide": _safe_round(sub["Pesticide"].mean()),
        "avg_rainfall": _safe_round(sub["Weather_Rainfall_mm"].mean()),
        "avg_temp": _safe_round(sub["Avg_Temperature_C"].mean()),
        "soil_N": _safe_round(sub["Soil_N"].mean()),
        "soil_P": _safe_round(sub["Soil_P"].mean()),
        "soil_K": _safe_round(sub["Soil_K"].mean()),
        "soil_pH": _safe_round(sub["Soil_pH"].mean()),
        "trend": trend,
    }


def state_profile(df: pd.DataFrame, state: str, crop: str = None,
                  season: str = None, year_range: tuple = None) -> Dict[str, Any]:
    sub = df[df["State"] == state]
    if crop:
        sub = sub[sub["Crop"] == crop]
    if season:
        sub = sub[sub["Season"] == season]
    if year_range:
        sub = sub[(sub["Crop_Year"] >= year_range[0]) & (sub["Crop_Year"] <= year_range[1])]
    if sub.empty:
        return {"error": f"No data for state: {state}"}
    y = sub["Yield"].dropna()
    return {
        "state": state,
        "avg_yield": _safe_round(y.mean()),
        "latest_yield": _safe_round(sub.sort_values("Crop_Year").tail(1)["Yield"].values[0]),
        "best_yield": _safe_round(y.max()),
        "worst_yield": _safe_round(y.min()),
        "yield_std": _safe_round(y.std()),
        "yield_cv": _safe_round(y.std() / y.mean() * 100 if y.mean() else None),
        "total_production": _safe_round(sub["Production"].sum() if "Production" in sub.columns else None),
        "total_area": _safe_round(sub["Area"].sum()),
        "avg_fertilizer": _safe_round(sub["Fertilizer"].mean()),
        "avg_pesticide": _safe_round(sub["Pesticide"].mean()),
        "avg_rainfall": _safe_round(sub["Weather_Rainfall_mm"].mean()),
        "avg_temp": _safe_round(sub["Avg_Temperature_C"].mean()),
        "avg_humidity": _safe_round(sub["Avg_Humidity_Percent"].mean()),
        "soil_N": _safe_round(sub["Soil_N"].mean()),
        "soil_P": _safe_round(sub["Soil_P"].mean()),
        "soil_K": _safe_round(sub["Soil_K"].mean()),
        "soil_pH": _safe_round(sub["Soil_pH"].mean()),
        "top_crops": sub.groupby("Crop")["Yield"].mean().sort_values(ascending=False).head(5).reset_index().rename(
            columns={"Yield": "avg_yield"}).to_dict(orient="records"),
    }


def state_crop_heatmap(df: pd.DataFrame, metric: str = "avg_yield") -> Dict[str, Any]:
    if metric == "avg_yield":
        pivot = df.pivot_table(values="Yield", index="State", columns="Crop", aggfunc="mean")
    elif metric == "latest_yield":
        latest_year = df["Crop_Year"].max()
        sub = df[df["Crop_Year"] >= latest_year - 2]
        pivot = sub.pivot_table(values="Yield", index="State", columns="Crop", aggfunc="mean")
    elif metric == "total_production" and "Production" in df.columns:
        pivot = df.pivot_table(values="Production", index="State", columns="Crop", aggfunc="sum")
    elif metric == "volatility":
        pivot = df.pivot_table(values="Yield", index="State", columns="Crop", aggfunc="std")
    else:
        pivot = df.pivot_table(values="Yield", index="State", columns="Crop", aggfunc="mean")
    pivot = pivot.round(4)
    return {
        "states": list(pivot.index),
        "crops": list(pivot.columns),
        "data": pivot.replace({np.nan: None}).to_dict(orient="index"),
        "metric": metric,
    }


def weather_yield_correlation(df: pd.DataFrame, crop: str = None, state: str = None) -> Dict[str, Any]:
    sub = df.copy()
    if crop:
        sub = sub[sub["Crop"] == crop]
    if state:
        sub = sub[sub["State"] == state]
    result = {}
    for weather_col, label in [
        ("Weather_Rainfall_mm", "Rainfall vs Yield"),
        ("Avg_Temperature_C", "Temperature vs Yield"),
        ("Avg_Humidity_Percent", "Humidity vs Yield"),
    ]:
        pair = sub[[weather_col, "Yield"]].dropna()
        if len(pair) >= 5:
            pearson_r, pearson_p = stats.pearsonr(pair[weather_col], pair["Yield"])
            spearman_r, spearman_p = stats.spearmanr(pair[weather_col], pair["Yield"])
            result[weather_col] = {
                "label": label,
                "n": len(pair),
                "pearson_r": _safe_round(pearson_r),
                "pearson_p": _safe_round(pearson_p),
                "spearman_r": _safe_round(spearman_r),
                "spearman_p": _safe_round(spearman_p),
                "caution": "Correlation ≠ Causation. These are statistical associations only.",
                "scatter_data": pair.rename(columns={weather_col: "x", "Yield": "y"})
                                     .sample(min(500, len(pair)), random_state=42)
                                     .replace({np.nan: None})
                                     .to_dict(orient="records"),
            }
    return result


def soil_yield_correlation(df: pd.DataFrame, crop: str = None) -> Dict[str, Any]:
    sub = df[df["Crop"] == crop] if crop else df.copy()
    result = {}
    for soil_col, label in [
        ("Soil_N", "N vs Yield"), ("Soil_P", "P vs Yield"),
        ("Soil_K", "K vs Yield"), ("Soil_pH", "pH vs Yield"),
    ]:
        pair = sub[[soil_col, "Yield"]].dropna()
        if len(pair) >= 5:
            pearson_r, pearson_p = stats.pearsonr(pair[soil_col], pair["Yield"])
            spearman_r, spearman_p = stats.spearmanr(pair[soil_col], pair["Yield"])
            result[soil_col] = {
                "label": label,
                "n": len(pair),
                "pearson_r": _safe_round(pearson_r),
                "pearson_p": _safe_round(pearson_p),
                "spearman_r": _safe_round(spearman_r),
                "spearman_p": _safe_round(spearman_p),
                "caution": "Correlation ≠ Causation. These are statistical associations only.",
                "scatter_data": pair.rename(columns={soil_col: "x", "Yield": "y"})
                                     .sample(min(300, len(pair)), random_state=42)
                                     .replace({np.nan: None})
                                     .to_dict(orient="records"),
            }
    return result


def descriptive_stats(df: pd.DataFrame, col: str) -> Dict[str, Any]:
    s = df[col].dropna()
    if s.empty:
        return {}
    return {
        "n": len(s), "mean": _safe_round(s.mean()), "median": _safe_round(s.median()),
        "std": _safe_round(s.std()), "min": _safe_round(s.min()), "max": _safe_round(s.max()),
        "q25": _safe_round(s.quantile(0.25)), "q75": _safe_round(s.quantile(0.75)),
        "cv": _safe_round(s.std() / s.mean() * 100 if s.mean() else None),
        "skewness": _safe_round(float(stats.skew(s))),
        "kurtosis": _safe_round(float(stats.kurtosis(s))),
    }


def opportunity_score(df: pd.DataFrame, state: str, weights: Dict[str, float] = None) -> List[Dict]:
    """
    Rank crops for a state using a transparent formula with user-adjustable weights.
    Components: predicted yield, historical yield, trend, stability, data support.
    """
    w = weights or {"historical_yield": 0.35, "trend": 0.20, "stability": 0.20, "data_support": 0.25}
    sub = df[df["State"] == state]
    if sub.empty:
        return []
    scores = []
    all_crops = sub["Crop"].unique()
    for crop in all_crops:
        cs = sub[sub["Crop"] == crop]["Yield"].dropna()
        if len(cs) < 2:
            continue
        h_yield = float(cs.mean())
        stability = 1.0 / (float(cs.std()) + 1e-9) if cs.std() > 0 else 0
        years = sub[sub["Crop"] == crop][["Crop_Year", "Yield"]].dropna()
        if len(years) >= 3:
            slope = float(np.polyfit(years["Crop_Year"], years["Yield"], 1)[0])
        else:
            slope = 0.0
        data_support = min(1.0, len(cs) / 20.0)
        scores.append({"crop": crop, "avg_yield": _safe_round(h_yield),
                       "n_obs": len(cs), "trend_slope": _safe_round(slope),
                       "raw_stability": stability, "data_support": _safe_round(data_support)})

    if not scores:
        return []
    # Normalize components 0-1
    def norm(arr): r = max(arr) - min(arr); return [(v - min(arr)) / r if r else 0.5 for v in arr]
    yields = norm([s["avg_yield"] or 0 for s in scores])
    trends = norm([s["trend_slope"] or 0 for s in scores])
    stabs = norm([s["raw_stability"] for s in scores])
    supports = norm([s["data_support"] or 0 for s in scores])
    for i, s in enumerate(scores):
        s["opportunity_score"] = _safe_round(
            w["historical_yield"] * yields[i] +
            w["trend"] * trends[i] +
            w["stability"] * stabs[i] +
            w["data_support"] * supports[i]
        )
    return sorted(scores, key=lambda x: -(x["opportunity_score"] or 0))


def generate_insights(df: pd.DataFrame, crop: str = None, state: str = None) -> List[Dict]:
    """Auto-generate evidence-based insights."""
    insights = []
    sub = df.copy()
    if crop:
        sub = sub[sub["Crop"] == crop]
    if state:
        sub = sub[sub["State"] == state]

    # Best crop by yield
    if not crop and not sub.empty:
        bc = df.groupby("Crop")["Yield"].mean().idxmax()
        bv = _safe_round(df.groupby("Crop")["Yield"].mean().max())
        insights.append({"type": "performance", "icon": "🏆",
                         "title": "Top Performing Crop",
                         "text": f"{bc} has the highest average yield ({bv}) across all states."})

    # Trend for selected crop/state
    if not sub.empty:
        trend_data = sub.groupby("Crop_Year")["Yield"].mean().dropna()
        if len(trend_data) >= 5:
            slope = float(np.polyfit(trend_data.index, trend_data.values, 1)[0])
            direction = "increasing" if slope > 0.05 else "declining" if slope < -0.05 else "stable"
            label = crop or "Selected crops"
            insights.append({"type": "trend", "icon": "📈" if slope > 0 else "📉",
                              "title": "Yield Trend",
                              "text": f"{label} shows a {direction} yield trend (slope: {_safe_round(slope)} per year)."})

    # Rainfall correlation
    corr_data = sub[["Weather_Rainfall_mm", "Yield"]].dropna()
    if len(corr_data) >= 20:
        r, p = stats.pearsonr(corr_data["Weather_Rainfall_mm"], corr_data["Yield"])
        direction = "positive" if r > 0.1 else "negative" if r < -0.1 else "weak"
        insights.append({"type": "climate", "icon": "🌧",
                         "title": "Rainfall Association",
                         "text": f"Rainfall shows a {direction} statistical association with yield (Pearson r={_safe_round(r)}). Correlation ≠ Causation."})

    # Soil pH
    if state:
        ph = df[df["State"] == state]["Soil_pH"].mean()
        if not np.isnan(ph):
            insights.append({"type": "soil", "icon": "🌱",
                              "title": "Soil pH",
                              "text": f"{state} has a mean soil pH of {_safe_round(ph)} in the supplied dataset."})

    # Volatility warning
    if crop and state:
        cv_data = df[(df["Crop"] == crop) & (df["State"] == state)]["Yield"].dropna()
        if len(cv_data) >= 3:
            cv = cv_data.std() / cv_data.mean() * 100 if cv_data.mean() else 0
            if cv > 30:
                insights.append({"type": "risk", "icon": "⚠",
                                  "title": "Yield Volatility",
                                  "text": f"Coefficient of variation for {crop} in {state} is {_safe_round(cv)}% — indicating high yield variability."})
    return insights
