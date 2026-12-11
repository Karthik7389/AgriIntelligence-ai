"""
Data Loader: reads CSVs, validates schemas, normalizes state names.
"""
import hashlib
import json
import pandas as pd
import numpy as np
from pathlib import Path
from typing import Optional, Dict, Any
from app.config import CROP_YIELD_FILE, SOIL_FILE, WEATHER_FILE

# ------------------------------------------------------------------
# State name normalisation map
# ------------------------------------------------------------------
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


CROP_YIELD_SCHEMA = {
    "Crop": str,
    "Crop_Year": "numeric",
    "Season": str,
    "State": str,
    "Area": "numeric",
    "Production": "numeric",
    "Annual_Rainfall": "numeric",
    "Fertilizer": "numeric",
    "Pesticide": "numeric",
    "Yield": "numeric",
}

SOIL_SCHEMA = {
    "state": str,
    "N": "numeric",
    "P": "numeric",
    "K": "numeric",
    "pH": "numeric",
}

WEATHER_SCHEMA = {
    "state": "any",
    "year": "numeric",
    "avg_temp_c": "numeric",
    "total_rainfall_mm": "numeric",
    "avg_humidity_percent": "numeric",
}


def validate_schema(df: pd.DataFrame, schema: dict, dataset_name: str) -> list:
    issues = []
    for col, dtype in schema.items():
        if col not in df.columns:
            issues.append(f"[{dataset_name}] Missing required column: '{col}'")
        elif dtype == "numeric":
            non_numeric = pd.to_numeric(df[col], errors="coerce").isna() & df[col].notna()
            if non_numeric.sum() > 0:
                issues.append(f"[{dataset_name}] Column '{col}' has {non_numeric.sum()} non-numeric values")
    return issues


def file_hash(path: Path) -> str:
    h = hashlib.md5()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def load_crop_yield(path: Path = None) -> Dict[str, Any]:
    p = path or CROP_YIELD_FILE
    if not p.exists():
        return {"error": f"File not found: {p}", "df": None, "issues": []}
    df = pd.read_csv(p, low_memory=False)
    # Column normalization mapping
    col_map = {
        "crop": "Crop",
        "year": "Crop_Year",
        "crop_year": "Crop_Year",
        "season": "Season",
        "state": "State",
        "area": "Area",
        "production": "Production",
        "yield": "Yield",
        "fertilizer": "Fertilizer",
        "pesticide": "Pesticide",
        "weather_rainfall_mm": "Weather_Rainfall_mm",
        "annual_rainfall": "Weather_Rainfall_mm",
        "avg_temperature_c": "Avg_Temperature_C",
        "avg_humidity_percent": "Avg_Humidity_Percent",
    }
    renames = {c: col_map[c.strip().lower()] for c in df.columns if c.strip().lower() in col_map}
    df = df.rename(columns=renames)
    df.columns = [c.strip() for c in df.columns]

    issues = validate_schema(df, CROP_YIELD_SCHEMA, "CropYield")
    if "State" in df.columns:
        df["State"] = df["State"].apply(normalize_state)
    for col in ["Crop_Year", "Area", "Production", "Annual_Rainfall", "Weather_Rainfall_mm", "Avg_Temperature_C", "Avg_Humidity_Percent", "Fertilizer", "Pesticide", "Yield"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
    for col in ["Crop", "Season"]:
        if col in df.columns:
            df[col] = df[col].astype(str).str.strip()
    return {
        "df": df,
        "issues": issues,
        "row_count": len(df),
        "columns": list(df.columns),
        "hash": file_hash(p) if p.exists() else "",
    }


def load_soil(path: Path = None) -> Dict[str, Any]:
    p = path or SOIL_FILE
    if not p.exists():
        return {"error": f"File not found: {p}", "df": None, "issues": []}
    df = pd.read_csv(p, low_memory=False)
    col_map = {
        "state": "state",
        "soil_n": "N",
        "n": "N",
        "soil_p": "P",
        "p": "P",
        "soil_k": "K",
        "k": "K",
        "soil_ph": "pH",
        "ph": "pH",
    }
    renames = {c: col_map[c.strip().lower()] for c in df.columns if c.strip().lower() in col_map}
    df = df.rename(columns=renames)
    df.columns = [c.strip() for c in df.columns]

    issues = validate_schema(df, SOIL_SCHEMA, "Soil")
    if "state" in df.columns:
        df["state"] = df["state"].apply(normalize_state)
    for col in ["N", "P", "K", "pH"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
    return {
        "df": df,
        "issues": issues,
        "row_count": len(df),
        "columns": list(df.columns),
        "hash": file_hash(p) if p.exists() else "",
    }


def load_weather(path: Path = None) -> Dict[str, Any]:
    p = path or WEATHER_FILE
    if not p.exists():
        return {"error": f"File not found: {p}", "df": None, "issues": []}
    df = pd.read_csv(p, low_memory=False)
    col_map = {
        "state": "state",
        "year": "year",
        "crop_year": "year",
        "weather_rainfall_mm": "total_rainfall_mm",
        "total_rainfall_mm": "total_rainfall_mm",
        "annual_rainfall": "total_rainfall_mm",
        "avg_temperature_c": "avg_temp_c",
        "avg_temp_c": "avg_temp_c",
        "avg_humidity_percent": "avg_humidity_percent",
    }
    renames = {c: col_map[c.strip().lower()] for c in df.columns if c.strip().lower() in col_map}
    df = df.rename(columns=renames)
    df.columns = [c.strip() for c in df.columns]

    issues = validate_schema(df, WEATHER_SCHEMA, "Weather")
    if "state" in df.columns:
        df["state"] = df["state"].apply(normalize_state)
    if "year" in df.columns:
        df["year"] = pd.to_numeric(df["year"], errors="coerce")
    for col in ["avg_temp_c", "total_rainfall_mm", "avg_humidity_percent"]:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")
    return {
        "df": df,
        "issues": issues,
        "row_count": len(df),
        "columns": list(df.columns),
        "hash": file_hash(p) if p.exists() else "",
    }

