"""
Inference engine: load model, engineer features for single prediction,
run OOD detection and reliability scoring.
"""
import numpy as np
import pandas as pd
from typing import Dict, Any, Optional, List
from app.ml.model_registry import load_best_model
from app.ml.feature_engineering import (
    compute_base_features, FORWARD_PREDICTION_FEATURES, TARGET
)


def _training_distribution(pipeline, feature_cols: List[str], train_df: pd.DataFrame) -> Dict[str, Any]:
    """Compute per-feature percentile bounds from training data."""
    dist = {}
    for col in feature_cols:
        if col in train_df.columns and pd.api.types.is_numeric_dtype(train_df[col]):
            s = train_df[col].dropna()
            dist[col] = {
                "p1": float(s.quantile(0.01)),
                "p5": float(s.quantile(0.05)),
                "p25": float(s.quantile(0.25)),
                "p75": float(s.quantile(0.75)),
                "p95": float(s.quantile(0.95)),
                "p99": float(s.quantile(0.99)),
                "mean": float(s.mean()),
                "std": float(s.std()),
            }
    return dist


def check_ood(input_dict: Dict[str, Any], training_dist: Dict[str, Any],
              threshold_sigma: float = 3.0) -> Dict[str, Any]:
    """Out-of-distribution check: flag if input > threshold_sigma from training mean."""
    flags = []
    for col, dist in training_dist.items():
        val = input_dict.get(col)
        if val is None or not isinstance(val, (int, float)):
            continue
        if dist["std"] > 0:
            z = abs((val - dist["mean"]) / dist["std"])
            if z > threshold_sigma:
                flags.append({
                    "feature": col,
                    "input_value": val,
                    "training_mean": round(dist["mean"], 4),
                    "training_std": round(dist["std"], 4),
                    "z_score": round(z, 2),
                    "in_training_pct": round(
                        sum(1 for v in [dist["p1"], dist["p5"], dist["p95"], dist["p99"]]
                            if dist["p1"] <= val <= dist["p99"]) / 4 * 100, 1),
                })
    is_ood = len(flags) > 0
    return {"is_ood": is_ood, "flagged_features": flags,
            "ood_count": len(flags), "threshold_sigma": threshold_sigma}


def compute_reliability(ood_result: Dict[str, Any], n_historical_obs: int,
                         yield_volatility: float) -> Dict[str, Any]:
    """
    Reliability score from:
    - OOD flags
    - Historical observation count for this crop-state
    - Historical yield volatility
    """
    score = 100
    reasons = []

    if ood_result["is_ood"]:
        penalty = min(40, ood_result["ood_count"] * 10)
        score -= penalty
        reasons.append(f"Input is outside trained distribution on {ood_result['ood_count']} feature(s)")

    if n_historical_obs < 3:
        score -= 30
        reasons.append(f"Very few historical observations for this crop-state ({n_historical_obs})")
    elif n_historical_obs < 10:
        score -= 15
        reasons.append(f"Limited historical observations ({n_historical_obs})")

    if not np.isnan(yield_volatility) and yield_volatility > 0:
        if yield_volatility > 2.0:
            score -= 15
            reasons.append("High historical yield volatility for this crop-state")
        elif yield_volatility > 1.0:
            score -= 5

    score = max(0, min(100, score))

    if score >= 70:
        label = "High Support"
    elif score >= 40:
        label = "Moderate Support"
    else:
        label = "Low Support"

    return {"score": score, "label": label, "reasons": reasons}


def predict(input_data: Dict[str, Any], integrated_df: pd.DataFrame) -> Dict[str, Any]:
    """
    Full inference pipeline:
    1. Build input feature row
    2. Compute derived features
    3. Fetch historical stats
    4. Run OOD check
    5. Predict with best saved model
    6. Compute reliability
    """
    model_info = load_best_model()
    if model_info is None:
        return {"error": "No trained model found. Please train the model first."}

    pipeline = model_info["pipeline"]
    metadata = model_info["metadata"]
    feature_cols = metadata.get("feature_cols", FORWARD_PREDICTION_FEATURES)

    crop = input_data.get("Crop")
    state = input_data.get("State")
    season = input_data.get("Season")
    year = input_data.get("Crop_Year")

    # Build a single-row DataFrame
    row = {
        "Crop": crop, "State": state, "Season": season, "Crop_Year": year,
        "Area": input_data.get("Area", 1.0),
        "Fertilizer": input_data.get("Fertilizer", 0.0),
        "Pesticide": input_data.get("Pesticide", 0.0),
        "Soil_N": input_data.get("Soil_N"),
        "Soil_P": input_data.get("Soil_P"),
        "Soil_K": input_data.get("Soil_K"),
        "Soil_pH": input_data.get("Soil_pH"),
        "Avg_Temperature_C": input_data.get("Avg_Temperature_C"),
        "Weather_Rainfall_mm": input_data.get("Weather_Rainfall_mm"),
        "Avg_Humidity_Percent": input_data.get("Avg_Humidity_Percent"),
        "Original_Crop_Rainfall": input_data.get("Weather_Rainfall_mm"),
    }
    single_df = pd.DataFrame([row])
    single_df = compute_base_features(single_df)

    # Historical lookup from integrated dataset
    hist_cs = integrated_df[
        (integrated_df["Crop"] == crop) & (integrated_df["State"] == state)
    ]["Yield"].dropna()

    historical_avg = float(hist_cs.mean()) if len(hist_cs) else float("nan")
    hist_crop = integrated_df[integrated_df["Crop"] == crop]["Yield"].dropna()
    hist_state = integrated_df[integrated_df["State"] == state]["Yield"].dropna()

    crop_avg = float(hist_crop.mean()) if len(hist_crop) else float("nan")
    state_avg = float(hist_state.mean()) if len(hist_state) else float("nan")
    n_obs = len(hist_cs)
    volatility = float(hist_cs.std()) if len(hist_cs) >= 2 else float("nan")

    # Fill historical features
    single_df["Hist_CropState_Avg_Yield"] = historical_avg
    single_df["Hist_Crop_Avg_Yield"] = crop_avg
    single_df["Hist_State_Avg_Yield"] = state_avg
    single_df["Hist_CropState_Count"] = n_obs
    single_df["Hist_CropState_Volatility"] = volatility
    single_df["Hist_YoY_Yield_Change"] = float("nan")
    single_df["Hist_Trend_Slope"] = float("nan")

    # Climate anomalies from training dist
    for col, anom_col, group_col in [
        ("Weather_Rainfall_mm", "Rainfall_Anomaly", "State"),
        ("Avg_Temperature_C", "Temp_Anomaly", "State"),
        ("Avg_Humidity_Percent", "Humidity_Anomaly", "State"),
    ]:
        state_data = integrated_df[integrated_df["State"] == state][col].dropna()
        if len(state_data) >= 2 and row.get(col) is not None:
            val = row[col]
            mu, sigma = state_data.mean(), state_data.std()
            single_df[anom_col] = (val - mu) / (sigma + 1e-9)
        else:
            single_df[anom_col] = 0.0

    # Select only features the model knows
    avail_features = [f for f in feature_cols if f in single_df.columns]
    missing_features = [f for f in feature_cols if f not in single_df.columns]
    for mf in missing_features:
        single_df[mf] = np.nan

    X = single_df[feature_cols]
    prediction = float(pipeline.predict(X)[0])

    # OOD check — use numeric input values
    numeric_inputs = {k: v for k, v in row.items() if isinstance(v, (int, float)) and v is not None}
    ood = check_ood(numeric_inputs, metadata.get("training_dist", {}))
    reliability = compute_reliability(ood, n_obs, volatility)

    # SHAP local explanation
    from app.ml.explainer import get_local_explanation
    explanation = get_local_explanation(pipeline, X, avail_features, prediction)

    # Recent trend
    recent = integrated_df[
        (integrated_df["Crop"] == crop) &
        (integrated_df["State"] == state)
    ].sort_values("Crop_Year").tail(5)["Yield"].dropna()
    if len(recent) >= 3:
        yrs = list(range(len(recent)))
        slope = float(np.polyfit(yrs, recent.values, 1)[0])
    else:
        slope = float("nan")

    return {
        "predicted_yield": round(prediction, 4),
        "model_name": metadata.get("best_model_name", "Unknown"),
        "model_test_r2": metadata.get("test_r2"),
        "model_test_mae": metadata.get("test_mae"),
        "historical_avg_crop_state": round(historical_avg, 4) if not np.isnan(historical_avg) else None,
        "historical_avg_crop": round(crop_avg, 4) if not np.isnan(crop_avg) else None,
        "historical_avg_state": round(state_avg, 4) if not np.isnan(state_avg) else None,
        "n_historical_observations": n_obs,
        "recent_trend_slope": round(slope, 4) if not np.isnan(slope) else None,
        "ood": ood,
        "reliability": reliability,
        "explanation": explanation,
        "features_used": avail_features,
        "missing_features": missing_features,
        "model_version": metadata.get("version"),
    }
