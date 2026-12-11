"""
ML router: predict, optimize, recommend, model performance, explain, retrain.
"""
import numpy as np
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from app.state import state
from app.ml.inference import predict as do_predict
from app.ml.optimizer import run_optimization, get_historical_bounds
from app.ml.explainer import get_global_importance
from app.ml.feature_engineering import leakage_audit, TARGET
from app.ml.model_registry import list_model_versions
from app.services.analytics_engine import opportunity_score
from app.services.training_orchestrator import start_training_async

router = APIRouter(prefix="/api/ml", tags=["ml"])


class PredictRequest(BaseModel):
    Crop: str
    State: str
    Season: str
    Crop_Year: int
    Area: float = 1.0
    Fertilizer: float = 0.0
    Pesticide: float = 0.0
    Weather_Rainfall_mm: Optional[float] = None
    Avg_Temperature_C: Optional[float] = None
    Avg_Humidity_Percent: Optional[float] = None
    Soil_N: Optional[float] = None
    Soil_P: Optional[float] = None
    Soil_K: Optional[float] = None
    Soil_pH: Optional[float] = None


class OptimizeRequest(BaseModel):
    Crop: str
    State: str
    Season: str
    Crop_Year: int
    Area: float = 1.0
    Fertilizer: Optional[float] = None
    Pesticide: Optional[float] = None
    Weather_Rainfall_mm: Optional[float] = None
    Avg_Temperature_C: Optional[float] = None
    Avg_Humidity_Percent: Optional[float] = None
    Soil_N: Optional[float] = None
    Soil_P: Optional[float] = None
    Soil_K: Optional[float] = None
    Soil_pH: Optional[float] = None
    objective: str = "maximize_yield"
    optimizable: Optional[List[str]] = None


def _require_model():
    if state.pipeline is None:
        from app.ml.model_registry import load_best_model
        loaded = load_best_model()
        if not loaded:
            raise HTTPException(400, "No trained model found. Please train first.")
        state.pipeline = loaded["pipeline"]
        state.best_model_name = loaded["metadata"].get("best_model_name")
        state.feature_cols = loaded["metadata"].get("feature_cols")
        state.training_dist = loaded["metadata"].get("training_dist", {})
    if state.integrated_df is None:
        raise HTTPException(400, "Data not loaded. Call /api/data/load-demo first.")


def _fill_soil_weather(data: dict) -> dict:
    """Auto-fill soil/weather from integrated dataset if not provided."""
    df = state.integrated_df
    if df is None:
        return data
    s = data.get("State")
    y = data.get("Crop_Year")
    state_df = df[df["State"] == s] if s else df

    if data.get("Soil_N") is None and "Soil_N" in df.columns:
        v = state_df["Soil_N"].mean()
        data["Soil_N"] = float(v) if not np.isnan(v) else None
    if data.get("Soil_P") is None and "Soil_P" in df.columns:
        v = state_df["Soil_P"].mean()
        data["Soil_P"] = float(v) if not np.isnan(v) else None
    if data.get("Soil_K") is None and "Soil_K" in df.columns:
        v = state_df["Soil_K"].mean()
        data["Soil_K"] = float(v) if not np.isnan(v) else None
    if data.get("Soil_pH") is None and "Soil_pH" in df.columns:
        v = state_df["Soil_pH"].mean()
        data["Soil_pH"] = float(v) if not np.isnan(v) else None

    if y:
        wy_df = df[(df["State"] == s) & (df["Crop_Year"] == y)] if s else df[df["Crop_Year"] == y]
        if wy_df.empty and s:
            wy_df = df[df["State"] == s]
    else:
        wy_df = state_df

    if data.get("Weather_Rainfall_mm") is None and "Weather_Rainfall_mm" in df.columns:
        v = wy_df["Weather_Rainfall_mm"].mean()
        data["Weather_Rainfall_mm"] = float(v) if not np.isnan(v) else None
    if data.get("Avg_Temperature_C") is None and "Avg_Temperature_C" in df.columns:
        v = wy_df["Avg_Temperature_C"].mean()
        data["Avg_Temperature_C"] = float(v) if not np.isnan(v) else None
    if data.get("Avg_Humidity_Percent") is None and "Avg_Humidity_Percent" in df.columns:
        v = wy_df["Avg_Humidity_Percent"].mean()
        data["Avg_Humidity_Percent"] = float(v) if not np.isnan(v) else None
    return data


@router.post("/predict")
async def predict(req: PredictRequest):
    _require_model()
    data = req.dict()
    data = _fill_soil_weather(data)
    result = do_predict(data, state.integrated_df)
    if "error" in result:
        raise HTTPException(400, result["error"])
    return result


@router.post("/optimize")
async def optimize(req: OptimizeRequest):
    _require_model()
    data = req.dict()
    objective = data.pop("objective", "maximize_yield")
    optimizable = data.pop("optimizable", None)
    data = _fill_soil_weather(data)
    result = run_optimization(
        baseline_inputs=data,
        pipeline=state.pipeline,
        feature_cols=state.feature_cols,
        integrated_df=state.integrated_df,
        objective=objective,
        optimizable=optimizable,
    )
    return result


@router.post("/recommend")
async def recommend(State: str, Season: Optional[str] = None,
                    Crop_Year: Optional[int] = None,
                    n: int = 10):
    if state.integrated_df is None:
        raise HTTPException(400, "Data not loaded.")
    df = state.integrated_df
    scores = opportunity_score(df, State)
    return {
        "state": State,
        "ranked_crops": scores[:n],
        "methodology": "Ranked by composite opportunity score: historical yield (35%), trend (20%), stability (20%), data support (25%)",
        "caution": "Rankings are model estimates and historical associations. Not guaranteed agronomic recommendations.",
    }


@router.get("/performance")
async def model_performance():
    results = state.training_results
    if not results:
        from app.ml.model_registry import load_best_model
        loaded = load_best_model()
        if loaded:
            return {
                "persisted_model": loaded["metadata"],
                "note": "Full leaderboard only available after in-session training",
            }
        raise HTTPException(400, "No training results. Train the model first.")
    return {
        "leaderboard": results.get("leaderboard", []),
        "best_model": results.get("best_model_name"),
        "train_samples": results.get("train_samples"),
        "val_samples": results.get("val_samples"),
        "test_samples": results.get("test_samples"),
        "split_info": state.split_info,
        "feature_cols": state.feature_cols,
        "leakage_audit": leakage_audit(),
        "model_card": {
            "objective": "Predict crop yield from pre-harvest features",
            "target": TARGET,
            "excluded_features": ["Production"],
            "exclusion_reason": "Production = Yield × Area (target leakage)",
            "validation_strategy": "Temporal split — no random shuffling",
            "train_years": state.split_info.get("train_years") if state.split_info else None,
            "val_years": state.split_info.get("val_years") if state.split_info else None,
            "test_years": state.split_info.get("test_years") if state.split_info else None,
            "known_limitations": [
                "State-level soil values do not represent every farm within a state",
                "Historical patterns may not generalize to future climate conditions",
                "Predictions are model estimates, not yield guarantees",
                "Missing variables: irrigation, cultivar, pests, disease, microclimate",
            ],
        },
    }


@router.get("/explain/global")
async def global_explanation():
    if state.global_importance:
        return state.global_importance
    if state.pipeline and state.feature_cols and state.train_df is not None:
        sample = state.train_df[state.feature_cols].dropna().sample(
            min(200, len(state.train_df)), random_state=42)
        imp = get_global_importance(state.pipeline, sample,
                                    state.feature_cols, state.best_model_name)
        state.global_importance = imp
        return imp
    raise HTTPException(400, "Model not trained yet.")


@router.get("/training-status")
async def training_status():
    return {
        "is_training": state.is_training,
        "progress": state.training_progress,
        "error": state.training_error,
    }


@router.post("/retrain")
async def retrain(background_tasks: BackgroundTasks):
    if state.is_training:
        raise HTTPException(400, "Training already in progress")
    background_tasks.add_task(start_training_async)
    return {"message": "Retraining started in background", "status": "training"}


@router.get("/versions")
async def model_versions():
    return list_model_versions()


@router.get("/historical-bounds")
async def historical_bounds(crop: str, state_name: str = None):
    if state.integrated_df is None:
        raise HTTPException(400, "Data not loaded.")
    bounds = get_historical_bounds(state.integrated_df, crop, state_name or "")
    return bounds
