"""
Optimization engine: maximize predicted yield under constraints.
Supports multi-objective optimization.
"""
import numpy as np
import pandas as pd
from typing import Dict, Any, List, Optional
from scipy.optimize import minimize, differential_evolution


OPTIMIZABLE_INPUTS = ["Fertilizer", "Pesticide", "Weather_Rainfall_mm",
                       "Avg_Temperature_C", "Avg_Humidity_Percent",
                       "Soil_pH", "Soil_N", "Soil_P", "Soil_K"]


def get_historical_bounds(integrated_df: pd.DataFrame, crop: str,
                           state: str) -> Dict[str, Dict[str, float]]:
    """Return observed min/max for each optimizable input for the crop-state."""
    subset = integrated_df[
        (integrated_df["Crop"] == crop) & (integrated_df["State"] == state)
    ]
    if len(subset) < 5:
        # Fall back to global crop bounds
        subset = integrated_df[integrated_df["Crop"] == crop]
    if len(subset) < 5:
        subset = integrated_df

    bounds = {}
    for col in OPTIMIZABLE_INPUTS:
        if col in subset.columns:
            s = subset[col].dropna()
            if len(s):
                bounds[col] = {
                    "min": float(s.quantile(0.05)),
                    "max": float(s.quantile(0.95)),
                    "mean": float(s.mean()),
                    "std": float(s.std()),
                }
    return bounds


def run_optimization(baseline_inputs: Dict[str, Any],
                      pipeline,
                      feature_cols: List[str],
                      integrated_df: pd.DataFrame,
                      objective: str = "maximize_yield",
                      optimizable: List[str] = None,
                      user_bounds: Dict[str, tuple] = None) -> Dict[str, Any]:
    """
    Optimize over specified inputs within historical bounds.
    Returns optimized inputs, predicted yield, change from baseline.
    """
    from app.ml.inference import predict as do_predict
    from app.ml.feature_engineering import compute_base_features

    crop = baseline_inputs.get("Crop")
    state = baseline_inputs.get("State")
    hist_bounds = get_historical_bounds(integrated_df, crop, state)

    opt_vars = optimizable or ["Fertilizer", "Pesticide"]
    opt_vars = [v for v in opt_vars if v in hist_bounds]
    if not opt_vars:
        return {"error": "No optimizable variables with historical bounds."}

    lower_bounds = []
    upper_bounds = []
    for v in opt_vars:
        b = hist_bounds[v]
        lo = user_bounds.get(v, (None, None))[0] if user_bounds else None
        hi = user_bounds.get(v, (None, None))[1] if user_bounds else None
        lower_bounds.append(lo if lo is not None else b["min"])
        upper_bounds.append(hi if hi is not None else b["max"])

    scipy_bounds = list(zip(lower_bounds, upper_bounds))

    def build_inputs(x_vec):
        inp = dict(baseline_inputs)
        for i, v in enumerate(opt_vars):
            inp[v] = float(x_vec[i])
        return inp

    def objective_fn(x_vec):
        inp = build_inputs(x_vec)
        row = {
            "Crop": inp.get("Crop"), "State": inp.get("State"),
            "Season": inp.get("Season"), "Crop_Year": inp.get("Crop_Year"),
            "Area": inp.get("Area", 1.0),
            "Fertilizer": inp.get("Fertilizer", 0),
            "Pesticide": inp.get("Pesticide", 0),
            "Soil_N": inp.get("Soil_N"), "Soil_P": inp.get("Soil_P"),
            "Soil_K": inp.get("Soil_K"), "Soil_pH": inp.get("Soil_pH"),
            "Avg_Temperature_C": inp.get("Avg_Temperature_C"),
            "Weather_Rainfall_mm": inp.get("Weather_Rainfall_mm"),
            "Avg_Humidity_Percent": inp.get("Avg_Humidity_Percent"),
            "Original_Crop_Rainfall": inp.get("Weather_Rainfall_mm"),
        }
        single = pd.DataFrame([row])
        single = compute_base_features(single)
        for col in ["Hist_CropState_Avg_Yield", "Hist_Crop_Avg_Yield",
                    "Hist_State_Avg_Yield", "Hist_CropState_Count",
                    "Hist_CropState_Volatility", "Hist_YoY_Yield_Change", "Hist_Trend_Slope"]:
            single[col] = np.nan
        for col in ["Rainfall_Anomaly", "Temp_Anomaly", "Humidity_Anomaly"]:
            single[col] = 0.0
        for fc in feature_cols:
            if fc not in single.columns:
                single[fc] = np.nan
        try:
            pred = float(pipeline.predict(single[feature_cols])[0])
        except Exception:
            pred = 0.0

        if objective == "maximize_yield":
            return -pred
        elif objective == "maximize_yield_min_fertilizer":
            fert = inp.get("Fertilizer", 0)
            fert_norm = fert / (hist_bounds.get("Fertilizer", {}).get("max", 1) or 1)
            return -pred + 0.3 * fert_norm
        elif objective == "maximize_yield_min_pesticide":
            pest = inp.get("Pesticide", 0)
            pest_norm = pest / (hist_bounds.get("Pesticide", {}).get("max", 1) or 1)
            return -pred + 0.3 * pest_norm
        elif objective == "balanced":
            fert_norm = inp.get("Fertilizer", 0) / (hist_bounds.get("Fertilizer", {}).get("max", 1) or 1)
            pest_norm = inp.get("Pesticide", 0) / (hist_bounds.get("Pesticide", {}).get("max", 1) or 1)
            return -pred + 0.15 * fert_norm + 0.15 * pest_norm
        return -pred

    # Baseline prediction
    baseline_pred_val = -objective_fn([baseline_inputs.get(v, 0) for v in opt_vars])

    # Differential evolution for global search
    try:
        result = differential_evolution(objective_fn, bounds=scipy_bounds,
                                         seed=42, maxiter=100, tol=0.001,
                                         workers=1, popsize=10)
        optimized_x = result.x
        optimized_pred = -result.fun
    except Exception as e:
        # Fallback to L-BFGS-B
        x0 = [(lo + hi) / 2 for lo, hi in scipy_bounds]
        result = minimize(objective_fn, x0, method="L-BFGS-B", bounds=scipy_bounds)
        optimized_x = result.x
        optimized_pred = -result.fun

    # Check extrapolation
    extrapolation_warnings = []
    for i, v in enumerate(opt_vars):
        val = float(optimized_x[i])
        b = hist_bounds[v]
        if val < b["min"] or val > b["max"]:
            extrapolation_warnings.append({
                "variable": v,
                "optimized_value": round(val, 4),
                "historical_min": round(b["min"], 4),
                "historical_max": round(b["max"], 4),
            })

    optimized_inputs = {v: round(float(optimized_x[i]), 4) for i, v in enumerate(opt_vars)}

    return {
        "objective": objective,
        "optimized_inputs": optimized_inputs,
        "optimized_predicted_yield": round(optimized_pred, 4),
        "baseline_predicted_yield": round(baseline_pred_val, 4),
        "yield_change": round(optimized_pred - baseline_pred_val, 4),
        "yield_change_pct": round((optimized_pred - baseline_pred_val) / (abs(baseline_pred_val) + 1e-9) * 100, 2),
        "historical_bounds": {k: {kk: round(vv, 4) for kk, vv in v.items()} for k, v in hist_bounds.items()},
        "extrapolation_warnings": extrapolation_warnings,
        "is_extrapolating": len(extrapolation_warnings) > 0,
        "optimized_variables": opt_vars,
        "note": "Model-estimated yield. Results are constrained to historical observed ranges by default.",
    }
