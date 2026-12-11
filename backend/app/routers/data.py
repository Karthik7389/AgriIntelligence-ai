"""
Data router: upload datasets, get summaries, quality reports, integration health.
"""
import os
import shutil
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException, BackgroundTasks
from fastapi.responses import JSONResponse
from app.state import state
from app.services.data_loader import load_crop_yield, load_soil, load_weather
from app.services.data_integrator import get_lineage
from app.services.training_orchestrator import start_training_async
from app.services.bootstrap import ensure_data_loaded
from app.config import WRITABLE_DATA_DIR, MAX_UPLOAD_SIZE_MB

router = APIRouter(prefix="/api/data", tags=["data"])


@router.get("/status")
async def data_status():
    ensure_data_loaded()
    return {
        "data_loaded": state.data_loaded,
        "is_training": state.is_training,
        "training_progress": state.training_progress,
        "training_error": state.training_error,
        "crop_records": len(state.crop_df) if state.crop_df is not None else 0,
        "integrated_records": len(state.integrated_df) if state.integrated_df is not None else 0,
        "best_model": state.best_model_name,
    }


@router.post("/load-demo")
async def load_demo():
    """Load the built-in demo datasets and trigger training."""
    if state.is_training:
        raise HTTPException(400, "Training already in progress")
    start_training_async()
    return {"message": "Demo data loading and training started", "status": "training"}


@router.post("/upload/{dataset_type}")
async def upload_dataset(dataset_type: str, file: UploadFile = File(...)):
    """Upload a new CSV dataset (crop, soil, weather)."""
    if dataset_type not in ["crop", "soil", "weather"]:
        raise HTTPException(400, "dataset_type must be: crop, soil, or weather")
    if not file.filename.endswith(".csv"):
        raise HTTPException(400, "Only CSV files are accepted")
    content = await file.read()
    if len(content) > MAX_UPLOAD_SIZE_MB * 1024 * 1024:
        raise HTTPException(400, f"File exceeds {MAX_UPLOAD_SIZE_MB}MB limit")

    names = {"crop": "crop_yield.csv", "soil": "state_soil_data.csv",
             "weather": "state_weather_data_1997_2020.csv"}
    WRITABLE_DATA_DIR.mkdir(parents=True, exist_ok=True)
    dest = WRITABLE_DATA_DIR / names[dataset_type]
    dest.write_bytes(content)

    # Validate
    if dataset_type == "crop":
        result = load_crop_yield(dest)
    elif dataset_type == "soil":
        result = load_soil(dest)
    else:
        result = load_weather(dest)

    if result.get("error"):
        dest.unlink(missing_ok=True)
        raise HTTPException(400, result["error"])

    return {
        "message": f"{dataset_type} dataset uploaded successfully",
        "rows": result["row_count"],
        "columns": result["columns"],
        "schema_issues": result.get("issues", []),
    }


@router.get("/summary")
async def data_summary():
    ensure_data_loaded()
    if state.integrated_df is None:
        raise HTTPException(400, "Data not loaded. Call /api/data/load-demo first.")
    df = state.integrated_df
    return {
        "total_records": len(df),
        "crops": sorted(df["Crop"].dropna().unique().tolist()),
        "states": sorted(df["State"].dropna().unique().tolist()),
        "seasons": sorted(df["Season"].dropna().unique().tolist()),
        "year_range": [int(df["Crop_Year"].min()), int(df["Crop_Year"].max())],
        "columns": list(df.columns),
    }


@router.get("/quality")
async def data_quality():
    ensure_data_loaded()
    if state.quality_reports is None:
        raise HTTPException(400, "Data not loaded yet.")
    return state.quality_reports


@router.get("/integration")
async def integration_report():
    ensure_data_loaded()
    if state.integration_report is None:
        raise HTTPException(400, "Data not integrated yet.")
    return state.integration_report


@router.get("/lineage")
async def data_lineage():
    return get_lineage()


@router.get("/raw")
async def raw_data(dataset: str = "integrated", page: int = 1,
                   page_size: int = 100, search: str = None,
                   crop: str = None, state_filter: str = None):
    ensure_data_loaded()
    dfs = {
        "integrated": state.integrated_df,
        "crop": state.crop_df,
        "soil": state.soil_df,
        "weather": state.weather_df,
    }
    df = dfs.get(dataset)
    if df is None:
        raise HTTPException(400, f"Dataset '{dataset}' not loaded.")
    if search:
        mask = df.astype(str).apply(lambda col: col.str.contains(search, case=False, na=False)).any(axis=1)
        df = df[mask]
    if crop and "Crop" in df.columns:
        df = df[df["Crop"] == crop]
    if state_filter and "State" in df.columns:
        df = df[df["State"] == state_filter]
    total = len(df)
    start = (page - 1) * page_size
    page_df = df.iloc[start:start + page_size]
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "columns": list(df.columns),
        "data": page_df.replace({float("nan"): None}).to_dict(orient="records"),
    }
