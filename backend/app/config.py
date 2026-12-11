import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"
REPORTS_DIR = BASE_DIR / "reports"

DATABASE_URL = f"sqlite:///{DATA_DIR}/agriintelligence.db"

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

CROP_YIELD_FILE = DATA_DIR / "crop_yield.csv"
SOIL_FILE = DATA_DIR / "state_soil_data.csv"
WEATHER_FILE = DATA_DIR / "state_weather_data_1997_2020.csv"

MAX_UPLOAD_SIZE_MB = 50
ALLOWED_EXTENSIONS = {".csv"}

TEMPORAL_SPLIT = {"train_pct": 0.70, "val_pct": 0.15, "test_pct": 0.15}

RANDOM_SEED = 42
