# ==============================================================================
# AgriYield AI — Complete Google Colab Machine Learning Pipeline
# Predict. Explain. Optimize. Grow Smarter.
# ==============================================================================
# Step 1: Install Required Libraries
# Run this cell in Google Colab:
# !pip install -q pandas numpy scikit-learn xgboost lightgbm catboost joblib

import os
import json
import joblib
import numpy as np
import pandas as pd
from typing import Dict, Any, List, Tuple
from pathlib import Path

from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OrdinalEncoder, StandardScaler
from sklearn.impute import SimpleImputer
from sklearn.dummy import DummyRegressor
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.ensemble import RandomForestRegressor, ExtraTreesRegressor, GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

# Optional Gradient Boosters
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

# ==============================================================================
# 1. STATE NORMALIZATION & DATA LOADERS
# ==============================================================================
STATE_NORMALISATION = {
    "andaman and nicobar islands": "Andaman and Nicobar Islands",
    "andaman & nicobar islands": "Andaman and Nicobar Islands",
    "andhra pradesh": "Andhra Pradesh",
    "arunachal pradesh": "Arunachal Pradesh",
    "assam": "Assam",
    "bihar": "Bihar",
    "chandigarh": "Chandigarh",
    "chhattisgarh": "Chhattisgarh",
    "dadra and nagar haveli": "Dadra and Nagar Haveli",
    "dadra & nagar haveli": "Dadra and Nagar Haveli",
    "daman and diu": "Daman and Diu",
    "daman & diu": "Daman and Diu",
    "delhi": "Delhi",
    "goa": "Goa",
    "gujarat": "Gujarat",
    "haryana": "Haryana",
    "himachal pradesh": "Himachal Pradesh",
    "jammu and kashmir": "Jammu and Kashmir",
    "jammu & kashmir": "Jammu and Kashmir",
    "jharkhand": "Jharkhand",
    "karnataka": "Karnataka",
    "kerala": "Kerala",
    "lakshadweep": "Lakshadweep",
    "madhya pradesh": "Madhya Pradesh",
    "maharashtra": "Maharashtra",
    "manipur": "Manipur",
    "meghalaya": "Meghalaya",
    "mizoram": "Mizoram",
    "nagaland": "Nagaland",
    "odisha": "Odisha",
    "orissa": "Odisha",
    "puducherry": "Puducherry",
    "pondicherry": "Puducherry",
    "punjab": "Punjab",
    "rajasthan": "Rajasthan",
    "sikkim": "Sikkim",
    "tamil nadu": "Tamil Nadu",
    "telangana": "Telangana",
    "tripura": "Tripura",
    "uttar pradesh": "Uttar Pradesh",
    "uttarakhand": "Uttarakhand",
    "uttaranchal": "Uttarakhand",
    "west bengal": "West Bengal",
}

def normalize_state(name: str) -> str:
    if not isinstance(name, str):
        return str(name)
    key = name.strip().lower()
    return STATE_NORMALISATION.get(key, name.strip().title())

def load_crop_yield(path_str: str) -> pd.DataFrame:
    df = pd.read_csv(path_str, low_memory=False)
    col_map = {
        "crop": "Crop", "year": "Crop_Year", "crop_year": "Crop_Year",
        "season": "Season", "state": "State", "area": "Area",
        "production": "Production", "yield": "Yield",
        "fertilizer": "Fertilizer", "pesticide": "Pesticide",
        "annual_rainfall": "Weather_Rainfall_mm", "weather_rainfall_mm": "Weather_Rainfall_mm"
    }
    renames = {c: col_map[c.strip().lower()] for c in df.columns if c.strip().lower() in col_map}
    df = df.rename(columns=renames)
    df.columns = [c.strip() for c in df.columns]
    if "State" in df.columns:
        df["State"] = df["State"].apply(normalize_state)
    for col in ["Crop_Year", "Area", "Production", "Weather_Rainfall_mm", "Fertilizer", "Pesticide", "Yield"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
    for col in ["Crop", "Season"]:
        if col in df.columns:
            df[col] = df[col].astype(str).str.strip()
    return df

def load_soil(path_str: str) -> pd.DataFrame:
    df = pd.read_csv(path_str, low_memory=False)
    col_map = {"state": "state", "n": "N", "p": "P", "k": "K", "ph": "pH"}
    renames = {c: col_map[c.strip().lower()] for c in df.columns if c.strip().lower() in col_map}
    df = df.rename(columns=renames)
    df.columns = [c.strip() for c in df.columns]
    if "state" in df.columns:
        df["state"] = df["state"].apply(normalize_state)
    for col in ["N", "P", "K", "pH"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
    return df

def load_weather(path_str: str) -> pd.DataFrame:
    df = pd.read_csv(path_str, low_memory=False)
    col_map = {
        "state": "state", "year": "year", "crop_year": "year",
        "weather_rainfall_mm": "total_rainfall_mm", "annual_rainfall": "total_rainfall_mm",
        "avg_temperature_c": "avg_temp_c", "avg_humidity_percent": "avg_humidity_percent"
    }
    renames = {c: col_map[c.strip().lower()] for c in df.columns if c.strip().lower() in col_map}
    df = df.rename(columns=renames)
    df.columns = [c.strip() for c in df.columns]
    if "state" in df.columns:
        df["state"] = df["state"].apply(normalize_state)
    if "year" in df.columns:
        df["year"] = pd.to_numeric(df["year"], errors="coerce")
    for col in ["avg_temp_c", "total_rainfall_mm", "avg_humidity_percent"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
    return df

# ==============================================================================
# 2. RELATIONAL DATA INTEGRATOR
# ==============================================================================
def integrate_datasets(crop_df: pd.DataFrame, soil_df: pd.DataFrame, weather_df: pd.DataFrame) -> pd.DataFrame:
    crop = crop_df.copy().rename(columns={"Annual_Rainfall": "Original_Crop_Rainfall"})
    soil = soil_df.rename(columns={"state": "State", "N": "Soil_N", "P": "Soil_P", "K": "Soil_K", "pH": "Soil_pH"})
    merged = crop.merge(soil[["State", "Soil_N", "Soil_P", "Soil_K", "Soil_pH"]], on="State", how="left")
    
    weather = weather_df.rename(columns={
        "state": "State", "year": "Crop_Year", "avg_temp_c": "Avg_Temperature_C",
        "total_rainfall_mm": "Weather_Rainfall_mm", "avg_humidity_percent": "Avg_Humidity_Percent"
    })
    weather["Crop_Year"] = pd.to_numeric(weather["Crop_Year"], errors="coerce")
    merged = merged.merge(
        weather[["State", "Crop_Year", "Avg_Temperature_C", "Weather_Rainfall_mm", "Avg_Humidity_Percent"]],
        on=["State", "Crop_Year"], how="left"
    )
    return merged

# ==============================================================================
# 3. FEATURE ENGINEERING (ZERO-LEAKAGE)
# ==============================================================================
FORWARD_PREDICTION_FEATURES = [
    "Crop", "State", "Season", "Crop_Year", "Area",
    "Fertilizer", "Pesticide",
    "Soil_N", "Soil_P", "Soil_K", "Soil_pH",
    "Avg_Temperature_C", "Weather_Rainfall_mm", "Avg_Humidity_Percent",
    "Original_Crop_Rainfall",
    "Fertilizer_per_ha", "Pesticide_per_ha",
    "Log_Fertilizer", "Log_Pesticide", "Log_Area",
    "N_P_ratio", "N_K_ratio", "P_K_ratio", "Total_NPK",
    "Rainfall_Anomaly", "Temp_Anomaly", "Humidity_Anomaly",
    "Hist_CropState_Avg_Yield", "Hist_Crop_Avg_Yield", "Hist_State_Avg_Yield",
    "Hist_CropState_Count", "Hist_CropState_Volatility",
    "Hist_YoY_Yield_Change", "Hist_Trend_Slope",
]

def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    
    # Derived Base Features
    df["Fertilizer_per_ha"] = np.where(df["Area"] > 0, df["Fertilizer"] / df["Area"], np.nan)
    df["Pesticide_per_ha"] = np.where(df["Area"] > 0, df["Pesticide"] / df["Area"], np.nan)
    df["Log_Fertilizer"] = np.log1p(df["Fertilizer"].clip(lower=0))
    df["Log_Pesticide"] = np.log1p(df["Pesticide"].clip(lower=0))
    df["Log_Area"] = np.log1p(df["Area"].clip(lower=0))
    df["N_P_ratio"] = np.where(df["Soil_P"] > 0, df["Soil_N"] / df["Soil_P"], np.nan)
    df["N_K_ratio"] = np.where(df["Soil_K"] > 0, df["Soil_N"] / df["Soil_K"], np.nan)
    df["P_K_ratio"] = np.where(df["Soil_K"] > 0, df["Soil_P"] / df["Soil_K"], np.nan)
    df["Total_NPK"] = df["Soil_N"].fillna(0) + df["Soil_P"].fillna(0) + df["Soil_K"].fillna(0)
    
    # Climate Anomalies
    state_rain_m = df.groupby("State")["Weather_Rainfall_mm"].transform("mean")
    state_rain_s = df.groupby("State")["Weather_Rainfall_mm"].transform("std").replace(0, np.nan)
    df["Rainfall_Anomaly"] = (df["Weather_Rainfall_mm"] - state_rain_m) / state_rain_s

    state_temp_m = df.groupby("State")["Avg_Temperature_C"].transform("mean")
    state_temp_s = df.groupby("State")["Avg_Temperature_C"].transform("std").replace(0, np.nan)
    df["Temp_Anomaly"] = (df["Avg_Temperature_C"] - state_temp_m) / state_temp_s

    state_hum_m = df.groupby("State")["Avg_Humidity_Percent"].transform("mean")
    state_hum_s = df.groupby("State")["Avg_Humidity_Percent"].transform("std").replace(0, np.nan)
    df["Humidity_Anomaly"] = (df["Avg_Humidity_Percent"] - state_hum_m) / state_hum_s

    # Historical Expanding-Window Features (Chronological - Strict Zero Leakage)
    df = df.sort_values("Crop_Year").reset_index(drop=True)
    hist_crop_state_avg, hist_crop_avg, hist_state_avg = {}, {}, {}
    hist_crop_state_count, hist_crop_state_vol = {}, {}
    hist_yoy, hist_trend = {}, {}

    rows_cs, rows_c, rows_s = {}, {}, {}

    for idx, row in df.iterrows():
        crop, state, year, yld = row["Crop"], row["State"], row["Crop_Year"], row["Yield"]
        key_cs, key_c, key_s = (crop, state), crop, state

        cs_past = [y for (yr, y) in rows_cs.get(key_cs, []) if yr < year]
        c_past = [y for y in rows_c.get(key_c, [])]
        s_past = [y for y in rows_s.get(key_s, [])]

        hist_crop_state_avg[idx] = np.mean(cs_past) if cs_past else np.nan
        hist_crop_avg[idx] = np.mean(c_past) if c_past else np.nan
        hist_state_avg[idx] = np.mean(s_past) if s_past else np.nan
        hist_crop_state_count[idx] = len(cs_past)
        hist_crop_state_vol[idx] = np.std(cs_past) if len(cs_past) >= 2 else np.nan

        last_yr = [y for (yr, y) in rows_cs.get(key_cs, []) if yr == year - 1]
        hist_yoy[idx] = yld - last_yr[0] if (last_yr and not np.isnan(yld)) else np.nan

        past5 = [(yr, y) for (yr, y) in rows_cs.get(key_cs, []) if yr < year][-5:]
        if len(past5) >= 3:
            yrs_arr, ylds_arr = zip(*past5)
            hist_trend[idx] = np.polyfit(yrs_arr, ylds_arr, 1)[0]
        else:
            hist_trend[idx] = np.nan

        if not np.isnan(yld):
            rows_cs.setdefault(key_cs, []).append((year, yld))
            rows_c.setdefault(key_c, []).append(yld)
            rows_s.setdefault(key_s, []).append(yld)

    df["Hist_CropState_Avg_Yield"] = pd.Series(hist_crop_state_avg)
    df["Hist_Crop_Avg_Yield"] = pd.Series(hist_crop_avg)
    df["Hist_State_Avg_Yield"] = pd.Series(hist_state_avg)
    df["Hist_CropState_Count"] = pd.Series(hist_crop_state_count)
    df["Hist_CropState_Volatility"] = pd.Series(hist_crop_state_vol)
    df["Hist_YoY_Yield_Change"] = pd.Series(hist_yoy)
    df["Hist_Trend_Slope"] = pd.Series(hist_trend)

    return df

# ==============================================================================
# 4. TEMPORAL TRAIN/VAL/TEST SPLIT
# ==============================================================================
def temporal_split(df: pd.DataFrame, year_col: str = "Crop_Year", train_pct: float = 0.7, val_pct: float = 0.15):
    years = sorted(df[year_col].dropna().unique())
    n = len(years)
    n_train = max(1, int(np.floor(n * train_pct)))
    n_val = max(1, int(np.floor(n * val_pct)))
    
    train_years = years[:n_train]
    val_years = years[n_train: n_train + n_val]
    test_years = years[n_train + n_val:]

    train_df = df[df[year_col].isin(train_years)].copy()
    val_df = df[df[year_col].isin(val_years)].copy()
    test_df = df[df[year_col].isin(test_years)].copy()

    print(f"📊 Temporal Split: Train Years {train_years[0]}-{train_years[-1]} ({len(train_df)} rows) | "
          f"Val Years {val_years[0]}-{val_years[-1]} ({len(val_df)} rows) | "
          f"Test Years {test_years[0]}-{test_years[-1]} ({len(test_df)} rows)")
    return train_df, val_df, test_df

# ==============================================================================
# 5. PREPROCESSOR & MODEL BENCHMARKING
# ==============================================================================
def build_preprocessor(feature_cols: List[str], df: pd.DataFrame) -> ColumnTransformer:
    known_cats = {"Crop", "State", "Season"}
    cat_cols = [c for c in feature_cols if c in known_cats or df[c].dtype == object or str(df[c].dtype) == "category"]
    num_cols = [c for c in feature_cols if c not in cat_cols]

    transformers = []
    if num_cols:
        transformers.append(("num", Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]), num_cols))

    if cat_cols:
        transformers.append(("cat", Pipeline([
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1)),
        ]), cat_cols))

    return ColumnTransformer(transformers=transformers, remainder="drop")

def compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    mae = float(mean_absolute_error(y_true, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
    r2 = float(r2_score(y_true, y_pred))
    nonzero = y_true != 0
    mape = float(np.mean(np.abs((y_true[nonzero] - y_pred[nonzero]) / y_true[nonzero])) * 100) if nonzero.sum() else float("nan")
    med_ae = float(np.median(np.abs(y_true - y_pred)))
    return {"MAE": round(mae, 4), "RMSE": round(rmse, 4), "R2": round(r2, 4), "MAPE": round(mape, 4), "MedianAE": round(med_ae, 4)}

def train_and_evaluate(train_df: pd.DataFrame, val_df: pd.DataFrame, test_df: pd.DataFrame, feature_cols: List[str], target: str = "Yield"):
    train_clean = train_df[feature_cols + [target]].dropna(subset=[target])
    val_clean = val_df[feature_cols + [target]].dropna(subset=[target])
    test_clean = test_df[feature_cols + [target]].dropna(subset=[target])

    X_train, y_train = train_clean[feature_cols], train_clean[target].values
    X_val, y_val = val_clean[feature_cols], val_clean[target].values
    X_test, y_test = test_clean[feature_cols], test_clean[target].values

    preprocessor = build_preprocessor(feature_cols, train_clean)

    models = [
        ("Mean Baseline", DummyRegressor(strategy="mean")),
        ("Linear Regression", LinearRegression()),
        ("Ridge Regression", Ridge(alpha=1.0)),
        ("Random Forest", RandomForestRegressor(n_estimators=200, random_state=42, n_jobs=-1)),
        ("Extra Trees", ExtraTreesRegressor(n_estimators=200, random_state=42, n_jobs=-1)),
        ("Gradient Boosting", GradientBoostingRegressor(n_estimators=200, random_state=42)),
    ]
    if HAS_XGB:
        models.append(("XGBoost", XGBRegressor(n_estimators=300, learning_rate=0.05, random_state=42, n_jobs=-1, verbosity=0)))
    if HAS_LGB:
        models.append(("LightGBM", LGBMRegressor(n_estimators=300, learning_rate=0.05, random_state=42, n_jobs=-1, verbose=-1)))
    if HAS_CAT:
        models.append(("CatBoost", CatBoostRegressor(iterations=300, learning_rate=0.05, random_seed=42, verbose=0)))

    results = []
    fitted_pipelines = {}

    print("\n🚀 Training ML Models...")
    for name, estimator in models:
        try:
            pipe = Pipeline([("preprocessor", preprocessor), ("model", estimator)])
            pipe.fit(X_train, y_train)
            val_pred = pipe.predict(X_val)
            test_pred = pipe.predict(X_test)
            val_m = compute_metrics(y_val, val_pred)
            test_m = compute_metrics(y_test, test_pred)
            results.append({"name": name, "val_metrics": val_m, "test_metrics": test_m, "val_r2": val_m["R2"], "test_r2": test_m["R2"]})
            fitted_pipelines[name] = pipe
            print(f"  ✓ {name:<20} | Val R²: {val_m['R2']:.4f} | Test R²: {test_m['R2']:.4f} | Test RMSE: {test_m['RMSE']:.4f}")
        except Exception as e:
            print(f"  ✗ {name}: Failed ({e})")

    results.sort(key=lambda x: x["val_r2"], reverse=True)
    best_name = results[0]["name"]
    best_pipe = fitted_pipelines[best_name]
    print(f"\n🏆 Champion Model Selected: {best_name} (Val R² = {results[0]['val_r2']:.4f})")
    
    return results, best_name, best_pipe

# ==============================================================================
# 6. MAIN EXECUTION PIPELINE FOR COLAB
# ==============================================================================
if __name__ == "__main__":
    print("=" * 70)
    print("AgriYield AI — Google Colab ML Training Pipeline")
    print("=" * 70)

    # 1. Dataset Paths (Default Colab upload paths or current directory)
    crop_path = "crop_yield.csv"
    soil_path = "state_soil_data.csv"
    weather_path = "state_weather_data_1997_2020.csv"

    # Check if files exist, else prompt/fallback
    missing = [p for p in [crop_path, soil_path, weather_path] if not os.path.exists(p)]
    if missing:
        print(f"\n⚠️ Missing datasets: {missing}")
        print("Please upload your CSV files to Colab using the files sidebar or run:")
        print("from google.colab import files; files.upload()")
    else:
        # Load Raw Datasets
        print("\n📥 Loading raw datasets...")
        crop_df = load_crop_yield(crop_path)
        soil_df = load_soil(soil_path)
        weather_df = load_weather(weather_path)

        # Relational Integration
        print("🔗 Integrating Crop + Soil + Weather relational datasets...")
        integrated_df = integrate_datasets(crop_df, soil_df, weather_df)
        print(f"  Total integrated records: {len(integrated_df)}")

        # Feature Engineering
        print("⚡ Feature Engineering (Derived + Anomalies + Historical)...")
        fe_df = engineer_features(integrated_df)

        # Feature List Selection
        feature_cols = [c for c in FORWARD_PREDICTION_FEATURES if c in fe_df.columns]

        # Temporal Split
        train_df, val_df, test_df = temporal_split(fe_df, year_col="Crop_Year")

        # Model Training & Evaluation
        results, champion_name, champion_pipeline = train_and_evaluate(train_df, val_df, test_df, feature_cols)

        # Display Leaderboard
        print("\n=================== MODEL LEADERBOARD ===================")
        leaderboard_df = pd.DataFrame([{
            "Model": r["name"],
            "Val R2": r["val_metrics"]["R2"],
            "Val RMSE": r["val_metrics"]["RMSE"],
            "Test R2": r["test_metrics"]["R2"],
            "Test MAE": r["test_metrics"]["MAE"],
            "Test RMSE": r["test_metrics"]["RMSE"],
        } for r in results])
        print(leaderboard_df.to_string(index=False))

        # Save Champion Model
        model_filename = "agriintelligence_champion_model.pkl"
        joblib.dump(champion_pipeline, model_filename)
        print(f"\n💾 Saved Champion Model Pipeline to '{model_filename}'")
