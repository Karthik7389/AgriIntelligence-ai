import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BACKEND_DIR.parent
IS_VERCEL = bool(os.getenv("VERCEL"))

# Prefer repo-root data/ in local dev; fall back to bundled backend/data/ on Vercel
if (REPO_DIR / "data" / "crop_yield.csv").exists():
    BASE_DIR = REPO_DIR
else:
    BASE_DIR = BACKEND_DIR

DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"

TMP_BASE = Path("/tmp/agriintelligence")
WRITABLE_DATA_DIR = (TMP_BASE / "data") if IS_VERCEL else DATA_DIR
WRITABLE_MODELS_DIR = (TMP_BASE / "models") if IS_VERCEL else MODELS_DIR
REPORTS_DIR = (TMP_BASE / "reports") if IS_VERCEL else (BASE_DIR / "reports")

DATABASE_URL = f"sqlite:///{WRITABLE_DATA_DIR}/agriintelligence.db"

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

CROP_YIELD_FILE = DATA_DIR / "crop_yield.csv"
SOIL_FILE = DATA_DIR / "state_soil_data.csv"
WEATHER_FILE = DATA_DIR / "state_weather_data_1997_2020.csv"

MAX_UPLOAD_SIZE_MB = 50
ALLOWED_EXTENSIONS = {".csv"}

TEMPORAL_SPLIT = {"train_pct": 0.70, "val_pct": 0.15, "test_pct": 0.15}

RANDOM_SEED = 42
