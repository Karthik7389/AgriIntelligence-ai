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
from app.services.bootstrap import ensure_data_loaded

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
        if not ensure_data_loaded():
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
