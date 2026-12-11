"""
AgriIntelligence AI — FastAPI Main Application
"""
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.database import init_db
from app.routers import data, analytics, ml, ai, reports
from app.state import state
from app.config import CROP_YIELD_FILE, SOIL_FILE, WEATHER_FILE

app = FastAPI(
    title="AgriIntelligence AI",
    description="AI-powered crop yield prediction and optimization platform",
    version="1.0.0",
    docs_url="/docs",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(data.router)
app.include_router(analytics.router)
app.include_router(ml.router)
app.include_router(ai.router)
app.include_router(reports.router)


@app.on_event("startup")
async def startup_event():
    """Initialize DB, load datasets into state synchronously, and restore persisted model."""
    try:
        init_db()
        datasets_available = (
            CROP_YIELD_FILE.exists() and
            SOIL_FILE.exists() and
            WEATHER_FILE.exists()
        )
        if datasets_available:
            print("[AgriIntelligence] Loading datasets into memory...")
            from app.services.data_loader import load_crop_yield, load_soil, load_weather
            from app.services.data_integrator import integrate
            from app.ml.model_registry import load_best_model

            c_res = load_crop_yield()
            s_res = load_soil()
            w_res = load_weather()
            if c_res.get("df") is not None:
                state.crop_df = c_res["df"]
                state.soil_df = s_res.get("df")
                state.weather_df = w_res.get("df")
                integrated, report = integrate(c_res["df"], s_res.get("df"), w_res.get("df"))
                state.integrated_df = integrated
                state.integration_report = report
                state.data_loaded = True
                print(f"[AgriIntelligence] Loaded {len(integrated)} integrated dataset records.")

            # Restore model if persisted
            persisted = load_best_model()
            if persisted:
                state.pipeline = persisted["pipeline"]
                state.best_model_name = persisted["metadata"].get("best_model_name")
                state.feature_cols = persisted["metadata"].get("feature_cols")
                state.training_dist = persisted["metadata"].get("training_dist")
                print(f"[AgriIntelligence] Restored champion model: {state.best_model_name}")
        else:
            print("[AgriIntelligence] Demo datasets not found. Upload via /api/data/upload or place CSVs in data/")
    except Exception as e:
        print(f"[AgriIntelligence Startup Error] {e}")
        import traceback
        traceback.print_exc()




@app.get("/")
async def root():
    return {
        "app": "AgriIntelligence AI",
        "version": "1.0.0",
        "tagline": "Predict. Explain. Optimize. Grow Smarter.",
        "docs": "/docs",
        "status": "/api/data/status",
    }


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "data_loaded": state.data_loaded,
        "training_progress": state.training_progress,
        "model_ready": state.pipeline is not None,
    }
