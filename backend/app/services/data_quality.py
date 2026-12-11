"""
Data Quality Engine: missing values, duplicates, invalid ranges, outliers.
"""
import pandas as pd
import numpy as np
from typing import Dict, Any, List


INVALID_RULES = {
    "Area": ("negative", lambda s: s < 0),
    "Production": ("negative", lambda s: s < 0),
    "Fertilizer": ("negative", lambda s: s < 0),
    "Pesticide": ("negative", lambda s: s < 0),
    "Soil_pH": ("impossible pH (must be 0-14)", lambda s: (s < 0) | (s > 14)),
    "Avg_Humidity_Percent": ("impossible humidity (must be 0-100)", lambda s: (s < 0) | (s > 100)),
    "Weather_Rainfall_mm": ("negative rainfall", lambda s: s < 0),
    "Avg_Temperature_C": ("impossible temperature (<-90 or >70)", lambda s: (s < -90) | (s > 70)),
    "Original_Crop_Rainfall": ("negative rainfall", lambda s: s < 0),
    "Yield": ("negative yield", lambda s: s < 0),
}


def analyse_missing(df: pd.DataFrame) -> Dict[str, Any]:
    total = len(df)
    missing = {}
    for col in df.columns:
        n = int(df[col].isna().sum())
        if n:
            missing[col] = {
                "count": n,
                "pct": round(n / total * 100, 2),
            }
    # Which states have most missing?
    state_col = "State" if "State" in df.columns else "state"
    if state_col in df.columns and missing:
        pass  # Could extend with per-state missing
    return missing


def analyse_duplicates(df: pd.DataFrame, subset: List[str] = None) -> Dict[str, Any]:
    all_dups = int(df.duplicated().sum())
    result = {"exact_duplicates": all_dups}
    if subset:
        key_dups = int(df.duplicated(subset=subset, keep=False).sum())
        result["key_duplicates"] = key_dups
        result["key_subset"] = subset
    return result


def analyse_invalid(df: pd.DataFrame) -> Dict[str, Any]:
    invalid = {}
    for col, (desc, rule) in INVALID_RULES.items():
        if col in df.columns:
            mask = rule(df[col].dropna())
            n = int(mask.sum())
            if n:
                invalid[col] = {"count": n, "description": desc}
    return invalid


def analyse_outliers_iqr(df: pd.DataFrame, numeric_cols: List[str]) -> Dict[str, Any]:
    outliers = {}
    for col in numeric_cols:
        if col not in df.columns:
            continue
        s = df[col].dropna()
        Q1 = s.quantile(0.25)
        Q3 = s.quantile(0.75)
        IQR = Q3 - Q1
        lo = Q1 - 1.5 * IQR
        hi = Q3 + 1.5 * IQR
        n = int(((s < lo) | (s > hi)).sum())
        if n:
            outliers[col] = {
                "count": n,
                "lower_fence": round(float(lo), 4),
                "upper_fence": round(float(hi), 4),
                "Q1": round(float(Q1), 4),
                "Q3": round(float(Q3), 4),
            }
    return outliers


def analyse_outliers_zscore(df: pd.DataFrame, numeric_cols: List[str], threshold: float = 3.0) -> Dict[str, Any]:
    outliers = {}
    for col in numeric_cols:
        if col not in df.columns:
            continue
        s = df[col].dropna()
        z = (s - s.mean()) / (s.std() + 1e-9)
        n = int((z.abs() > threshold).sum())
        if n:
            outliers[col] = {"count": n, "zscore_threshold": threshold}
    return outliers


def full_quality_report(df: pd.DataFrame, dataset_name: str, key_cols: List[str] = None) -> Dict[str, Any]:
    numeric_cols = list(df.select_dtypes(include=np.number).columns)
    return {
        "dataset": dataset_name,
        "rows": len(df),
        "columns": len(df.columns),
        "missing": analyse_missing(df),
        "duplicates": analyse_duplicates(df, subset=key_cols),
        "invalid_values": analyse_invalid(df),
        "outliers_iqr": analyse_outliers_iqr(df, numeric_cols),
        "outliers_zscore": analyse_outliers_zscore(df, numeric_cols),
    }
