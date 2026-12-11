"""
Model Trainer: trains multiple models, evaluates on temporal split, selects best.
"""
import numpy as np
import pandas as pd
from typing import Dict, Any, List, Tuple
from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OrdinalEncoder, StandardScaler
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.ensemble import RandomForestRegressor, ExtraTreesRegressor, GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.dummy import DummyRegressor
from app.config import RANDOM_SEED

try:
    from xgboost import XGBRegressor
    HAS_XGB = True
except ImportError:
    HAS_XGB = False

try:
    from lightgbm import LGBMRegressor
    HAS_LGB = True
except ImportError:
    HAS_LGB = False

try:
    from catboost import CatBoostRegressor
    HAS_CAT = True
except ImportError:
    HAS_CAT = False


def get_model_definitions(random_state: int = RANDOM_SEED) -> List[Tuple[str, Any]]:
    models = [
        ("Mean Baseline", DummyRegressor(strategy="mean")),
        ("Linear Regression", LinearRegression()),
        ("Ridge Regression", Ridge(alpha=1.0)),
        ("Random Forest", RandomForestRegressor(n_estimators=200, random_state=random_state, n_jobs=-1)),
        ("Extra Trees", ExtraTreesRegressor(n_estimators=200, random_state=random_state, n_jobs=-1)),
        ("Gradient Boosting", GradientBoostingRegressor(n_estimators=200, random_state=random_state)),
    ]
    if HAS_XGB:
        models.append(("XGBoost", XGBRegressor(n_estimators=300, learning_rate=0.05,
                                                random_state=random_state, verbosity=0, n_jobs=-1)))
    if HAS_LGB:
        models.append(("LightGBM", LGBMRegressor(n_estimators=300, learning_rate=0.05,
                                                   random_state=random_state, n_jobs=-1, verbose=-1)))
    if HAS_CAT:
        models.append(("CatBoost", CatBoostRegressor(iterations=300, learning_rate=0.05,
                                                      random_seed=random_state, verbose=0)))
    return models


def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    mae = float(mean_absolute_error(y_true, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
    r2 = float(r2_score(y_true, y_pred))
    nonzero = y_true != 0
    mape = float(np.mean(np.abs((y_true[nonzero] - y_pred[nonzero]) / y_true[nonzero])) * 100) if nonzero.sum() else float("nan")
    med_ae = float(np.median(np.abs(y_true - y_pred)))
    return {"MAE": round(mae, 4), "RMSE": round(rmse, 4), "R2": round(r2, 4),
            "MAPE": round(mape, 4), "MedianAE": round(med_ae, 4)}


from sklearn.impute import SimpleImputer


def build_preprocessor(feature_cols: List[str], df: pd.DataFrame) -> ColumnTransformer:
    known_cats = {"Crop", "State", "Season"}
    cat_cols = [c for c in feature_cols if c in known_cats or df[c].dtype == object or str(df[c].dtype) == "category"]
    num_cols = [c for c in feature_cols if c not in cat_cols]

    transformers = []
    if num_cols:
        num_pipeline = Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ])
        transformers.append(("num", num_pipeline, num_cols))

    if cat_cols:
        cat_pipeline = Pipeline([
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1)),
        ])
        transformers.append(("cat", cat_pipeline, cat_cols))

    return ColumnTransformer(transformers=transformers, remainder="drop")



def train_all_models(train_df: pd.DataFrame, val_df: pd.DataFrame, test_df: pd.DataFrame,
                     feature_cols: List[str], target: str = "Yield",
                     random_state: int = RANDOM_SEED) -> Dict[str, Any]:
    # Drop rows with missing target
    train_clean = train_df[feature_cols + [target]].dropna(subset=[target])
    val_clean = val_df[feature_cols + [target]].dropna(subset=[target])
    test_clean = test_df[feature_cols + [target]].dropna(subset=[target])

    X_train = train_clean[feature_cols]
    y_train = train_clean[target].values
    X_val = val_clean[feature_cols]
    y_val = val_clean[target].values
    X_test = test_clean[feature_cols]
    y_test = test_clean[target].values

    preprocessor = build_preprocessor(feature_cols, train_clean)
    model_defs = get_model_definitions(random_state)

    results = []
    fitted_pipelines = {}

    for name, estimator in model_defs:
        try:
            pipe = Pipeline([("preprocessor", preprocessor), ("model", estimator)])
            pipe.fit(X_train, y_train)
            val_pred = pipe.predict(X_val)
            test_pred = pipe.predict(X_test)
            val_metrics = compute_metrics(y_val, val_pred)
            test_metrics = compute_metrics(y_test, test_pred)
            results.append({
                "name": name,
                "val_metrics": val_metrics,
                "test_metrics": test_metrics,
                "val_r2": val_metrics["R2"],
            })
            fitted_pipelines[name] = pipe
        except Exception as e:
            results.append({"name": name, "error": str(e)})

    # Sort by val R2 descending (higher = better, filter out errors)
    valid = [r for r in results if "error" not in r]
    valid.sort(key=lambda x: x["val_r2"], reverse=True)
    for i, r in enumerate(valid):
        r["rank"] = i + 1
    for r in results:
        if "error" in r:
            r["rank"] = 999

    best_name = valid[0]["name"] if valid else None
    best_pipeline = fitted_pipelines.get(best_name)

    return {
        "leaderboard": results,
        "best_model_name": best_name,
        "best_pipeline": best_pipeline,
        "feature_cols": feature_cols,
        "train_samples": len(X_train),
        "val_samples": len(X_val),
        "test_samples": len(X_test),
        "random_state": random_state,
        "has_xgboost": HAS_XGB,
        "has_lightgbm": HAS_LGB,
        "has_catboost": HAS_CAT,
    }
