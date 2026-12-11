# AI-Powered Crop Yield Prediction and Optimization (AgriIntelligence AI)

An end-to-end machine learning and agricultural analytics platform for forecasting crop yields, analyzing soil and climate patterns, and optimizing input recommendations across Indian states (1997–2020).

## Key Features

- **Multi-Source Data Integration (`backend/app/services/data_integrator.py`)**: Relationally joins crop production, state-level soil fertility (`N`, `P`, `K`, `pH`), and historical meteorological records (`avg_temp_c`, `total_rainfall_mm`, `avg_humidity_percent`) into **19,689** integrated records covering **55 crops** and **30 states/UTs**.
- **ML Pipeline & Model Lab (`frontend/app/model-lab`)**: Trains and evaluates ensemble regression models (Random Forest, XGBoost, Gradient Boosting, LightGBM) with temporal train/validation/test splitting (`70% / 15% / 15%`).
- **Interactive Analytics Dashboards**:
  - Crop Intelligence (`crop-intel`)
  - State Intelligence (`state-intel`)
  - Climate Intelligence (`climate-intel`)
  - Soil Intelligence (`soil-intel`)
  - Yield Predictor (`predictor`)
  - Optimization & Crop Suitability (`optimization`, `suitability`)
  - Multi-Year Trends & Comparisons (`trends`, `comparison`)
- **AI Analyst & Reporting**: Supports Gemini-assisted insights (optional `GEMINI_API_KEY`) with a built-in rule-based fallback and downloadable PDF/Excel reports.

## Tech Stack

- **Backend**: FastAPI, Uvicorn, Pandas, NumPy, Scikit-learn, XGBoost, LightGBM, CatBoost, SHAP, SQLAlchemy, ReportLab
- **Frontend**: Next.js 14, React 18, TypeScript, Tailwind CSS, Recharts, Framer Motion, Zustand

## Project Structure

```text
├── backend/
│   ├── app/
│   │   ├── ml/           # Feature engineering, training, inference & registry
│   │   ├── routers/      # API endpoints (data, analytics, ml, ai, reports)
│   │   ├── services/     # Data loader, relational integrator, analytics, AI analyst
│   │   ├── config.py     # Configuration & temporal split settings
│   │   └── main.py       # FastAPI entry point
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── app/              # Next.js App Router pages
│   ├── components/       # UI components
│   ├── lib/              # API client & helpers
│   └── package.json
├── data/
│   ├── crop_yield.csv
│   ├── state_soil_data.csv
│   └── state_weather_data_1997_2020.csv
├── models/
│   └── registry.json     # Model version & metrics metadata
└── agriyield_colab_notebook.py
```

## Datasets

1. **Crop Yield Data (`data/crop_yield.csv`)**: Area, production, fertilizer, pesticide, season, and yield (1997–2020) sourced from DES / Ministry of Agriculture & Farmers Welfare.
2. **Weather Data (`data/state_weather_data_1997_2020.csv`)**: Annual state-wise temperature, rainfall, and humidity sourced from IMD.
3. **Soil Data (`data/state_soil_data.csv`)**: State-level N, P, K, and pH profiles sourced from the Soil Health Card (SHC) / ICAR-IISS framework.

> **Note on Model Binaries**: Large `.pkl` model binaries (up to 213 MB) are excluded from Git tracking via `.gitignore`. After cloning, train or regenerate models from the **Model Lab** page or via `/api/ml/train`.

## Local Setup

### 1. Backend (FastAPI)

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

API docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. Next.js automatically proxies `/api/*` requests to `http://localhost:8000/api/*`.
