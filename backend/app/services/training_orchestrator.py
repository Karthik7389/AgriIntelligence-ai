"""
Training orchestrator: runs the full pipeline in background.
"""
import threading
import numpy as np
from typing import Optional
from app.state import state
from app.services.data_loader import load_crop_yield, load_soil, load_weather
from app.services.data_integrator import integrate
from app.services.data_quality import full_quality_report
from app.ml.feature_engineering import engineer_features, get_feature_cols, TARGET
from app.ml.temporal_split import temporal_split
from app.ml.trainer import train_all_models
from app.ml.model_registry import save_model
from app.ml.explainer import get_global_importance
from app.config import CROP_YIELD_FILE, SOIL_FILE, WEATHER_FILE


def _compute_training_dist(df, feature_cols):
    from app.ml.inference import _training_distribution
    return _training_distribution(None, feature_cols, df)


def run_training_pipeline(crop_path=None, soil_path=None, weather_path=None):
    """Full pipeline: load → integrate → engineer → split → train → explain → persist."""
    try:
        state.is_training = True
        state.training_error = None

        state.set_progress("Loading datasets…")
        crop_result = load_crop_yield(crop_path or CROP_YIELD_FILE)
        soil_result = load_soil(soil_path or SOIL_FILE)
        weather_result = load_weather(weather_path or WEATHER_FILE)

        if crop_result.get("error"):
            raise ValueError(crop_result["error"])

        state.crop_df = crop_result["df"]
        state.soil_df = soil_result.get("df")
        state.weather_df = weather_result.get("df")

        state.set_progress("Integrating datasets…")
        soil_df = state.soil_df if state.soil_df is not None else __import__("pandas").DataFrame()
        weather_df = state.weather_df if state.weather_df is not None else __import__("pandas").DataFrame()

        integrated, report = integrate(state.crop_df, soil_df, weather_df)
        state.integrated_df = integrated
        state.integration_report = report
        state.data_loaded = True  # Enable immediate analytics access

        state.set_progress("Running data quality checks…")
        qr = {}
        qr["crop"] = full_quality_report(state.crop_df, "Crop Yield", key_cols=["Crop", "State", "Crop_Year", "Season"])
        if state.soil_df is not None:
            qr["soil"] = full_quality_report(state.soil_df, "Soil", key_cols=["state"])
        if state.weather_df is not None:
            qr["weather"] = full_quality_report(state.weather_df, "Weather", key_cols=["state", "year"])
        qr["integrated"] = full_quality_report(integrated, "Integrated", key_cols=["Crop", "State", "Crop_Year", "Season"])
        state.quality_reports = qr

        state.set_progress("Engineering features…")
        featured_df = engineer_features(integrated)

        state.set_progress("Performing temporal split…")
        train_df, val_df, test_df, split_info = temporal_split(featured_df)
        state.train_df = train_df
        state.val_df = val_df
        state.test_df = test_df
        state.split_info = split_info

        feature_cols = get_feature_cols(featured_df, mode="forward")
        state.feature_cols = feature_cols

        state.set_progress("Training multiple ML models…")
        results = train_all_models(train_df, val_df, test_df, feature_cols, TARGET)
        state.training_results = results
        state.pipeline = results["best_pipeline"]
        state.best_model_name = results["best_model_name"]

        state.set_progress("Computing training distribution for OOD detection…")
        state.training_dist = _compute_training_dist(train_df, feature_cols)

        state.set_progress("Computing SHAP feature importance…")
        if state.pipeline is not None:
            try:
                sample = train_df[feature_cols].dropna().sample(min(100, len(train_df)), random_state=42)
                state.global_importance = get_global_importance(
                    state.pipeline, sample, feature_cols, state.best_model_name)
            except Exception as se:
                print(f"[SHAP Warning] Global importance calculation skipped: {se}")
                state.global_importance = []

        state.set_progress("Persisting model…")
        # Best model test metrics
        leaderboard = results.get("leaderboard", [])
        best_entry = next((m for m in leaderboard if m.get("name") == results["best_model_name"]), {})
        test_metrics = best_entry.get("test_metrics", {})

        save_model(state.pipeline, {
            "best_model_name": results["best_model_name"],
            "feature_cols": feature_cols,
            "train_years": split_info["train_years"],
            "val_years": split_info["val_years"],
            "test_years": split_info["test_years"],
            "test_r2": test_metrics.get("R2"),
            "test_mae": test_metrics.get("MAE"),
            "training_dist": state.training_dist,
            "random_state": results["random_state"],
        })

        state.set_progress("ready")


    except Exception as e:
        state.training_error = str(e)
        state.set_progress("error")
        import traceback
        traceback.print_exc()
    finally:
        state.is_training = False


def start_training_async(crop_path=None, soil_path=None, weather_path=None):
    t = threading.Thread(
        target=run_training_pipeline,
        args=(crop_path, soil_path, weather_path),
        daemon=True,
    )
    t.start()
    return t
