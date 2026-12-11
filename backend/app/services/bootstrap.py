"""
Lazy, thread-safe initialization for datasets and fallback ML model.
Ensures endpoints work reliably across both local FastAPI startup and serverless cold starts.
"""
import threading
import pandas as pd
from app.state import state
from app.config import CROP_YIELD_FILE, SOIL_FILE, WEATHER_FILE, WRITABLE_DATA_DIR, RANDOM_SEED

_bootstrap_lock = threading.Lock()
_model_lock = threading.Lock()


def _resolve_dataset_files():
    """Prefer newly uploaded CSVs in WRITABLE_DATA_DIR if present, else bundled CSVs."""
    crop = WRITABLE_DATA_DIR / "crop_yield.csv"
    soil = WRITABLE_DATA_DIR / "state_soil_data.csv"
    weather = WRITABLE_DATA_DIR / "state_weather_data_1997_2020.csv"
    return (
        crop if crop.exists() else CROP_YIELD_FILE,
        soil if soil.exists() else SOIL_FILE,
        weather if weather.exists() else WEATHER_FILE,
    )


def ensure_data_loaded() -> bool:
    """Load and integrate datasets into state if not already in memory."""
    if state.data_loaded and state.integrated_df is not None:
        return True

    with _bootstrap_lock:
        if state.data_loaded and state.integrated_df is not None:
            return True

        crop_file, soil_file, weather_file = _resolve_dataset_files()
        if not (crop_file.exists() and soil_file.exists() and weather_file.exists()):
            return False

        from app.services.data_loader import load_crop_yield, load_soil, load_weather
        from app.services.data_integrator import integrate
        from app.ml.model_registry import load_best_model

        c_res = load_crop_yield(crop_file)
        s_res = load_soil(soil_file)
        w_res = load_weather(weather_file)

        if c_res.get("df") is None:
            return False

        state.crop_df = c_res["df"]
        state.soil_df = s_res.get("df")
        state.weather_df = w_res.get("df")

        soil_df = state.soil_df if state.soil_df is not None else pd.DataFrame()
        weather_df = state.weather_df if state.weather_df is not None else pd.DataFrame()
        integrated, report = integrate(state.crop_df, soil_df, weather_df)
        state.integrated_df = integrated
        state.integration_report = report
        state.data_loaded = True
        print(f"[AgriIntelligence] Loaded {len(integrated)} integrated dataset records.")

        if state.pipeline is None:
            persisted = load_best_model()
            if persisted:
                state.pipeline = persisted["pipeline"]
                state.best_model_name = persisted["metadata"].get("best_model_name")
                state.feature_cols = persisted["metadata"].get("feature_cols")
                state.training_dist = persisted["metadata"].get("training_dist")
                print(f"[AgriIntelligence] Restored champion model: {state.best_model_name}")

        return True


def ensure_model_ready() -> bool:
    """Ensure a trained pipeline exists in state; fit a fast Random Forest if no .pkl is present."""
    if not ensure_data_loaded():
        return False

    if state.pipeline is not None:
        return True

    with _model_lock:
        if state.pipeline is not None:
            return True

        from app.ml.model_registry import load_best_model
        persisted = load_best_model()
        if persisted:
            state.pipeline = persisted["pipeline"]
            state.best_model_name = persisted["metadata"].get("best_model_name")
            state.feature_cols = persisted["metadata"].get("feature_cols")
            state.training_dist = persisted["metadata"].get("training_dist", {})
            return True

        # Cold-start serverless fallback when large .pkl binaries are absent
        from sklearn.pipeline import Pipeline
        from sklearn.ensemble import RandomForestRegressor
        from app.ml.feature_engineering import engineer_features, get_feature_cols, TARGET
        from app.ml.temporal_split import temporal_split
        from app.ml.trainer import build_preprocessor, compute_metrics
        from app.ml.inference import _training_distribution

        featured_df = engineer_features(state.integrated_df)
        train_df, val_df, test_df, split_info = temporal_split(featured_df)
        feature_cols = get_feature_cols(featured_df, mode="forward")

        train_clean = train_df[feature_cols + [TARGET]].dropna(subset=[TARGET])
        val_clean = val_df[feature_cols + [TARGET]].dropna(subset=[TARGET])
        test_clean = test_df[feature_cols + [TARGET]].dropna(subset=[TARGET])

        preprocessor = build_preprocessor(feature_cols, train_clean)
        rf = RandomForestRegressor(n_estimators=60, max_depth=18, random_state=RANDOM_SEED, n_jobs=-1)
        pipe = Pipeline([("preprocessor", preprocessor), ("model", rf)])
        pipe.fit(train_clean[feature_cols], train_clean[TARGET].values)

        val_metrics = compute_metrics(val_clean[TARGET].values, pipe.predict(val_clean[feature_cols]))
        test_metrics = compute_metrics(test_clean[TARGET].values, pipe.predict(test_clean[feature_cols]))

        state.train_df = train_df
        state.val_df = val_df
        state.test_df = test_df
        state.split_info = split_info
        state.feature_cols = feature_cols
        state.pipeline = pipe
        state.best_model_name = "Random Forest"
        state.training_dist = _training_distribution(None, feature_cols, train_df)
        state.training_results = {
            "leaderboard": [
                {
                    "name": "Random Forest",
                    "val_metrics": val_metrics,
                    "test_metrics": test_metrics,
                    "val_r2": val_metrics["R2"],
                    "rank": 1,
                }
            ],
            "best_model_name": "Random Forest",
            "best_pipeline": pipe,
            "feature_cols": feature_cols,
            "train_samples": len(train_clean),
            "val_samples": len(val_clean),
            "test_samples": len(test_clean),
            "random_state": RANDOM_SEED,
        }
        state.set_progress("ready")
        return True
