"""
Data Integrator: joins crop + soil + weather datasets and produces
the canonical integrated_crop_yield_data DataFrame plus an integration report.
"""
import pandas as pd
import numpy as np
from typing import Tuple, Dict, Any

LINEAGE = {
    "Crop":                 {"source": "crop_yield.csv",                  "original_col": "Crop",                "transform": "strip",          "join_key": None},
    "Crop_Year":            {"source": "crop_yield.csv",                  "original_col": "Crop_Year",           "transform": "to_numeric",     "join_key": None},
    "Season":               {"source": "crop_yield.csv",                  "original_col": "Season",              "transform": "strip",          "join_key": None},
    "State":                {"source": "crop_yield.csv",                  "original_col": "State",               "transform": "normalize_state","join_key": None},
    "Area":                 {"source": "crop_yield.csv",                  "original_col": "Area",                "transform": "to_numeric",     "join_key": None},
    "Production":           {"source": "crop_yield.csv",                  "original_col": "Production",          "transform": "to_numeric",     "join_key": None},
    "Yield":                {"source": "crop_yield.csv",                  "original_col": "Yield",               "transform": "to_numeric",     "join_key": None},
    "Fertilizer":           {"source": "crop_yield.csv",                  "original_col": "Fertilizer",          "transform": "to_numeric",     "join_key": None},
    "Pesticide":            {"source": "crop_yield.csv",                  "original_col": "Pesticide",           "transform": "to_numeric",     "join_key": None},
    "Original_Crop_Rainfall":{"source": "crop_yield.csv",                 "original_col": "Annual_Rainfall",     "transform": "to_numeric",     "join_key": None},
    "Soil_N":               {"source": "state_soil_data.csv",             "original_col": "N",                   "transform": "to_numeric",     "join_key": "State"},
    "Soil_P":               {"source": "state_soil_data.csv",             "original_col": "P",                   "transform": "to_numeric",     "join_key": "State"},
    "Soil_K":               {"source": "state_soil_data.csv",             "original_col": "K",                   "transform": "to_numeric",     "join_key": "State"},
    "Soil_pH":              {"source": "state_soil_data.csv",             "original_col": "pH",                  "transform": "to_numeric",     "join_key": "State"},
    "Avg_Temperature_C":    {"source": "state_weather_data_1997_2020.csv","original_col": "avg_temp_c",          "transform": "to_numeric",     "join_key": "State+Year"},
    "Weather_Rainfall_mm":  {"source": "state_weather_data_1997_2020.csv","original_col": "total_rainfall_mm",   "transform": "to_numeric",     "join_key": "State+Year"},
    "Avg_Humidity_Percent": {"source": "state_weather_data_1997_2020.csv","original_col": "avg_humidity_percent","transform": "to_numeric",     "join_key": "State+Year"},
}


def integrate(crop_df: pd.DataFrame,
              soil_df: pd.DataFrame,
              weather_df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Perform relational joins:
      crop ← soil  via  State
      crop ← weather via State + Crop_Year=year
    Returns integrated DataFrame and a data-integration report.
    """
    report: Dict[str, Any] = {}
    report["total_crop_records"] = len(crop_df)

    # ── Rename Annual_Rainfall to preserve it ──────────────────────────
    crop = crop_df.copy()
    crop = crop.rename(columns={"Annual_Rainfall": "Original_Crop_Rainfall"})

    # ── Soil join ─────────────────────────────────────────────────────
    soil = soil_df.rename(columns={"state": "State", "N": "Soil_N", "P": "Soil_P",
                                    "K": "Soil_K", "pH": "Soil_pH"})
    soil_states = set(soil["State"].unique())
    crop_states = set(crop["State"].unique())
    matched_soil_states = soil_states & crop_states
    unmatched_soil_states = soil_states - crop_states

    report["soil_states_total"] = len(soil_states)
    report["soil_states_matched"] = len(matched_soil_states)
    report["soil_states_unmatched"] = sorted(unmatched_soil_states)

    # Check for duplicate soil state rows
    dup_soil = soil[soil.duplicated(subset=["State"], keep=False)]
    report["duplicate_soil_state_rows"] = len(dup_soil)

    # Merge crop ← soil (left join to keep all crop records)
    merged = crop.merge(soil[["State", "Soil_N", "Soil_P", "Soil_K", "Soil_pH"]],
                         on="State", how="left")

    # ── Weather join ───────────────────────────────────────────────────
    weather = weather_df.rename(columns={
        "state": "State",
        "year": "Crop_Year",
        "avg_temp_c": "Avg_Temperature_C",
        "total_rainfall_mm": "Weather_Rainfall_mm",
        "avg_humidity_percent": "Avg_Humidity_Percent",
    })
    weather["Crop_Year"] = pd.to_numeric(weather["Crop_Year"], errors="coerce")

    # Duplicate weather check
    dup_weather = weather[weather.duplicated(subset=["State", "Crop_Year"], keep=False)]
    report["duplicate_weather_state_year_rows"] = len(dup_weather)

    # How many crop state-year combos exist in weather?
    crop_sy = set(zip(merged["State"], merged["Crop_Year"].astype("Int64")))
    weather_sy = set(zip(weather["State"], weather["Crop_Year"].astype("Int64")))
    matched_sy = crop_sy & weather_sy
    unmatched_sy = crop_sy - weather_sy

    report["crop_state_year_combos"] = len(crop_sy)
    report["weather_state_year_matched"] = len(matched_sy)
    report["weather_state_year_unmatched"] = len(unmatched_sy)

    merged = merged.merge(
        weather[["State", "Crop_Year", "Avg_Temperature_C", "Weather_Rainfall_mm", "Avg_Humidity_Percent"]],
        on=["State", "Crop_Year"], how="left"
    )

    # ── Integration stats ──────────────────────────────────────────────
    report["integrated_records"] = len(merged)

    soil_cols = ["Soil_N", "Soil_P", "Soil_K", "Soil_pH"]
    weather_cols = ["Avg_Temperature_C", "Weather_Rainfall_mm", "Avg_Humidity_Percent"]

    no_soil = merged[soil_cols].isna().any(axis=1).sum()
    no_weather = merged[weather_cols].isna().any(axis=1).sum()
    fully_joined = merged[soil_cols + weather_cols].notna().all(axis=1).sum()

    report["records_missing_soil"] = int(no_soil)
    report["records_missing_weather"] = int(no_weather)
    report["fully_integrated_records"] = int(fully_joined)
    report["join_success_rate_pct"] = round(fully_joined / len(merged) * 100, 2) if len(merged) else 0

    # Nulls introduced by joining
    nulls_introduced = {}
    for col in soil_cols + weather_cols:
        n = int(merged[col].isna().sum())
        if n:
            nulls_introduced[col] = n
    report["nulls_introduced_by_join"] = nulls_introduced

    # Suspicious: both soil and weather missing
    both_missing = merged[soil_cols + weather_cols].isna().all(axis=1).sum()
    report["records_both_soil_weather_missing"] = int(both_missing)

    # Duplicate crop-state-year-season combos
    dup_crop = merged[merged.duplicated(
        subset=["Crop", "State", "Crop_Year", "Season"], keep=False)]
    report["duplicate_crop_state_year_season"] = len(dup_crop)

    return merged, report


def get_lineage() -> Dict[str, Any]:
    return LINEAGE
