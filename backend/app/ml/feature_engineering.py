"""
Feature Engineering: base + derived + historical features.
Critical: historical features must not leak future data.
Implements Mode A (historical) and Mode B (forward prediction).
"""
import pandas as pd
import numpy as np
from typing import List, Tuple


# Features excluded from forward prediction (leakage risk)
LEAKAGE_EXCLUDED = ["Production"]  # Production = Yield * Area, direct leakage

FORWARD_PREDICTION_FEATURES = [
    "Crop", "State", "Season", "Crop_Year", "Area",
    "Fertilizer", "Pesticide",
    "Soil_N", "Soil_P", "Soil_K", "Soil_pH",
    "Avg_Temperature_C", "Weather_Rainfall_mm", "Avg_Humidity_Percent",
    "Original_Crop_Rainfall",
    # Derived
    "Fertilizer_per_ha", "Pesticide_per_ha",
    "Log_Fertilizer", "Log_Pesticide", "Log_Area",
    "N_P_ratio", "N_K_ratio", "P_K_ratio", "Total_NPK",
    "Rainfall_Anomaly", "Temp_Anomaly", "Humidity_Anomaly",
    # Historical (leakage-safe when computed correctly)
    "Hist_CropState_Avg_Yield", "Hist_Crop_Avg_Yield", "Hist_State_Avg_Yield",
    "Hist_CropState_Count", "Hist_CropState_Volatility",
    "Hist_YoY_Yield_Change", "Hist_Trend_Slope",
]

TARGET = "Yield"


def safe_log(s: pd.Series) -> pd.Series:
    return np.log1p(s.clip(lower=0))


def compute_base_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    # Per-hectare
    df["Fertilizer_per_ha"] = np.where(df["Area"] > 0, df["Fertilizer"] / df["Area"], np.nan)
    df["Pesticide_per_ha"] = np.where(df["Area"] > 0, df["Pesticide"] / df["Area"], np.nan)
    # Log transforms
    df["Log_Fertilizer"] = safe_log(df["Fertilizer"])
    df["Log_Pesticide"] = safe_log(df["Pesticide"])
    df["Log_Area"] = safe_log(df["Area"])
    # NPK ratios
    df["N_P_ratio"] = np.where(df["Soil_P"] > 0, df["Soil_N"] / df["Soil_P"], np.nan)
    df["N_K_ratio"] = np.where(df["Soil_K"] > 0, df["Soil_N"] / df["Soil_K"], np.nan)
    df["P_K_ratio"] = np.where(df["Soil_K"] > 0, df["Soil_P"] / df["Soil_K"], np.nan)
    df["Total_NPK"] = df["Soil_N"].fillna(0) + df["Soil_P"].fillna(0) + df["Soil_K"].fillna(0)
    return df


def compute_climate_anomalies(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    state_rain_mean = df.groupby("State")["Weather_Rainfall_mm"].transform("mean")
    state_rain_std = df.groupby("State")["Weather_Rainfall_mm"].transform("std").replace(0, np.nan)
    df["Rainfall_Anomaly"] = (df["Weather_Rainfall_mm"] - state_rain_mean) / state_rain_std

    state_temp_mean = df.groupby("State")["Avg_Temperature_C"].transform("mean")
    state_temp_std = df.groupby("State")["Avg_Temperature_C"].transform("std").replace(0, np.nan)
    df["Temp_Anomaly"] = (df["Avg_Temperature_C"] - state_temp_mean) / state_temp_std

    state_hum_mean = df.groupby("State")["Avg_Humidity_Percent"].transform("mean")
    state_hum_std = df.groupby("State")["Avg_Humidity_Percent"].transform("std").replace(0, np.nan)
    df["Humidity_Anomaly"] = (df["Avg_Humidity_Percent"] - state_hum_mean) / state_hum_std
    return df


def compute_historical_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    CRITICAL: uses only PAST data relative to each record's year.
    Sorted by year, expanding window. No future leakage.
    """
    df = df.copy().sort_values("Crop_Year").reset_index(drop=True)

    hist_crop_state_avg = {}
    hist_crop_avg = {}
    hist_state_avg = {}
    hist_crop_state_count = {}
    hist_crop_state_vol = {}
    hist_yoy = {}
    hist_trend = {}

    rows_crop_state: dict = {}  # (Crop, State) -> list of (year, yield)
    rows_crop: dict = {}        # Crop -> list of yield
    rows_state: dict = {}       # State -> list of yield

    for idx, row in df.iterrows():
        crop, state, year, yld = row["Crop"], row["State"], row["Crop_Year"], row["Yield"]
        key_cs = (crop, state)
        key_c = crop
        key_s = state

        # Historical averages (BEFORE this year)
        cs_past = [y for (yr, y) in rows_crop_state.get(key_cs, []) if yr < year]
        c_past = [y for y in rows_crop.get(key_c, [])]
        s_past = [y for y in rows_state.get(key_s, [])]

        hist_crop_state_avg[idx] = np.mean(cs_past) if cs_past else np.nan
        hist_crop_avg[idx] = np.mean(c_past) if c_past else np.nan
        hist_state_avg[idx] = np.mean(s_past) if s_past else np.nan
        hist_crop_state_count[idx] = len(cs_past)
        hist_crop_state_vol[idx] = np.std(cs_past) if len(cs_past) >= 2 else np.nan

        # YoY: last year value for same crop-state
        last_yr = [y for (yr, y) in rows_crop_state.get(key_cs, []) if yr == year - 1]
        if last_yr and not np.isnan(yld):
            hist_yoy[idx] = yld - last_yr[0]
        else:
            hist_yoy[idx] = np.nan

        # Trend slope (linear) over past 5 years same crop-state
        past5 = [(yr, y) for (yr, y) in rows_crop_state.get(key_cs, []) if yr < year][-5:]
        if len(past5) >= 3:
            yrs_arr, ylds_arr = zip(*past5)
            slope = np.polyfit(yrs_arr, ylds_arr, 1)[0]
            hist_trend[idx] = slope
        else:
            hist_trend[idx] = np.nan

        # Update accumulators (include current record for future rows)
        if not np.isnan(yld):
            rows_crop_state.setdefault(key_cs, []).append((year, yld))
            rows_crop.setdefault(key_c, []).append(yld)
            rows_state.setdefault(key_s, []).append(yld)

    df["Hist_CropState_Avg_Yield"] = pd.Series(hist_crop_state_avg)
    df["Hist_Crop_Avg_Yield"] = pd.Series(hist_crop_avg)
    df["Hist_State_Avg_Yield"] = pd.Series(hist_state_avg)
    df["Hist_CropState_Count"] = pd.Series(hist_crop_state_count)
    df["Hist_CropState_Volatility"] = pd.Series(hist_crop_state_vol)
    df["Hist_YoY_Yield_Change"] = pd.Series(hist_yoy)
    df["Hist_Trend_Slope"] = pd.Series(hist_trend)

    return df


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    df = compute_base_features(df)
    df = compute_climate_anomalies(df)
    df = compute_historical_features(df)
    return df


def get_feature_cols(df: pd.DataFrame, mode: str = "forward") -> List[str]:
    """Return final feature list for given mode."""
    available = [c for c in FORWARD_PREDICTION_FEATURES if c in df.columns]
    if mode == "historical":
        # include Production for historical analysis (not ML target)
        if "Production" in df.columns:
            available = available + ["Production"]
    return available


def leakage_audit() -> dict:
    return {
        "excluded_features": LEAKAGE_EXCLUDED,
        "reason": {
            "Production": (
                "Production is the product of Yield × Area. "
                "Using Production as a predictor of Yield in Mode B (forward prediction) "
                "creates perfect target leakage. Production only becomes known AFTER harvest, "
                "so it is excluded from the forward prediction feature set."
            )
        },
        "safe_features": FORWARD_PREDICTION_FEATURES,
        "target": TARGET,
        "mode_a_description": "Historical analysis: Production can be displayed and analyzed.",
        "mode_b_description": "Forward prediction: Production is excluded. Only pre-harvest inputs are used.",
    }
