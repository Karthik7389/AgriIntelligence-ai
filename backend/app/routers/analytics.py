"""
Analytics router: overview, crops, states, trends, soil, weather, inputs, heatmap, insights.
"""
import numpy as np
from fastapi import APIRouter, HTTPException, Query
from typing import Optional, List
from app.state import state
from app.services import analytics_engine as ae
from app.services.bootstrap import ensure_data_loaded

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


def _require_data():
    ensure_data_loaded()
    if state.integrated_df is None:
        raise HTTPException(400, "Data not loaded. Call /api/data/load-demo first.")
    return state.integrated_df


def _apply_filters(df, crop=None, state_f=None, season=None, year_min=None, year_max=None):
    if crop:
        df = df[df["Crop"] == crop]
    if state_f:
        df = df[df["State"] == state_f]
    if season:
        df = df[df["Season"] == season]
    if year_min:
        df = df[df["Crop_Year"] >= year_min]
    if year_max:
        df = df[df["Crop_Year"] <= year_max]
    return df


@router.get("/overview")
async def overview():
    df = _require_data()
    return ae.overview_kpis(df)


@router.get("/crops")
async def crops_list():
    df = _require_data()
    return {"crops": sorted(df["Crop"].dropna().unique().tolist())}


@router.get("/states")
async def states_list():
    df = _require_data()
    return {"states": sorted(df["State"].dropna().unique().tolist())}


@router.get("/seasons")
async def seasons_list():
    df = _require_data()
    return {"seasons": sorted(df["Season"].dropna().unique().tolist())}


@router.get("/years")
async def years_list():
    df = _require_data()
    yrs = sorted([int(y) for y in df["Crop_Year"].dropna().unique()])
    return {"years": yrs, "min": yrs[0], "max": yrs[-1]}


@router.get("/top-crops")
async def top_crops(n: int = 10, metric: str = "avg_yield",
                    state_f: Optional[str] = Query(None, alias="state")):
    df = _require_data()
    if state_f:
        df = df[df["State"] == state_f]
    return ae.top_crops(df, n=n, metric=metric)


@router.get("/top-states")
async def top_states(n: int = 10, metric: str = "avg_yield",
                     crop: Optional[str] = None):
    df = _require_data()
    if crop:
        df = df[df["Crop"] == crop]
    return ae.top_states(df, n=n, metric=metric)


@router.get("/trends")
async def yield_trend(crop: Optional[str] = None,
                      state_f: Optional[str] = Query(None, alias="state"),
                      season: Optional[str] = None):
    df = _require_data()
    return ae.yield_trend(df, crop=crop, state=state_f, season=season)


@router.get("/crop/{crop_name}")
async def crop_profile(crop_name: str):
    df = _require_data()
    result = ae.crop_profile(df, crop_name)
    if "error" in result:
        raise HTTPException(404, result["error"])
    return result


@router.get("/state/{state_name}")
async def state_profile(state_name: str, crop: Optional[str] = None,
                         season: Optional[str] = None,
                         year_min: Optional[int] = None, year_max: Optional[int] = None):
    df = _require_data()
    year_range = (year_min, year_max) if year_min and year_max else None
    result = ae.state_profile(df, state_name, crop=crop, season=season, year_range=year_range)
    if "error" in result:
        raise HTTPException(404, result["error"])
    return result


@router.get("/heatmap")
async def heatmap(metric: str = "avg_yield"):
    df = _require_data()
    return ae.state_crop_heatmap(df, metric=metric)


@router.get("/weather-correlation")
async def weather_correlation(crop: Optional[str] = None,
                               state_f: Optional[str] = Query(None, alias="state")):
    df = _require_data()
    return ae.weather_yield_correlation(df, crop=crop, state=state_f)


@router.get("/soil-correlation")
async def soil_correlation(crop: Optional[str] = None):
    df = _require_data()
    return ae.soil_yield_correlation(df, crop=crop)


@router.get("/soil/{state_name}")
async def soil_profile(state_name: str):
    df = _require_data()
    sub = df[df["State"] == state_name]
    if sub.empty:
        raise HTTPException(404, f"No data for state: {state_name}")
    return {
        "state": state_name,
        "Soil_N": float(sub["Soil_N"].mean()) if sub["Soil_N"].notna().any() else None,
        "Soil_P": float(sub["Soil_P"].mean()) if sub["Soil_P"].notna().any() else None,
        "Soil_K": float(sub["Soil_K"].mean()) if sub["Soil_K"].notna().any() else None,
        "Soil_pH": float(sub["Soil_pH"].mean()) if sub["Soil_pH"].notna().any() else None,
    }


@router.get("/descriptive-stats")
async def descriptive_stats(column: str = "Yield",
                              crop: Optional[str] = None,
                              state_f: Optional[str] = Query(None, alias="state")):
    df = _require_data()
    df = _apply_filters(df, crop=crop, state_f=state_f)
    if column not in df.columns:
        raise HTTPException(400, f"Column '{column}' not found.")
    return ae.descriptive_stats(df, column)


@router.get("/opportunity-score")
async def opportunity_score(state_name: str):
    df = _require_data()
    return ae.opportunity_score(df, state_name)


@router.get("/insights")
async def insights(crop: Optional[str] = None,
                   state_f: Optional[str] = Query(None, alias="state")):
    df = _require_data()
    return ae.generate_insights(df, crop=crop, state=state_f)
