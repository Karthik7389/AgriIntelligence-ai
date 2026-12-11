"""
Model Registry: save/load versioned models with full metadata.
"""
import json
import joblib
from pathlib import Path
from datetime import datetime
from typing import Dict, Any, Optional
from app.config import MODELS_DIR, WRITABLE_MODELS_DIR

WRITABLE_MODELS_DIR.mkdir(parents=True, exist_ok=True)
BUNDLED_REGISTRY_FILE = MODELS_DIR / "registry.json"
REGISTRY_FILE = WRITABLE_MODELS_DIR / "registry.json"


def _load_registry() -> list:
    for reg_file in (REGISTRY_FILE, BUNDLED_REGISTRY_FILE):
        if reg_file.exists():
            with open(reg_file) as f:
                return json.load(f)
    return []


def _save_registry(registry: list):
    WRITABLE_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    with open(REGISTRY_FILE, "w") as f:
        json.dump(registry, f, indent=2, default=str)


def save_model(pipeline, metadata: Dict[str, Any]) -> str:
    WRITABLE_MODELS_DIR.mkdir(parents=True, exist_ok=True)
    registry = _load_registry()
    version = len(registry) + 1
    ts = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    model_path = WRITABLE_MODELS_DIR / f"model_v{version}_{ts}.pkl"
    meta_path = WRITABLE_MODELS_DIR / f"model_v{version}_{ts}_meta.json"

    joblib.dump(pipeline, model_path)

    entry = {
        "version": version,
        "model_path": str(model_path),
        "created_at": ts,
        "is_best": True,
        **metadata,
    }
    for r in registry:
        r["is_best"] = False

    registry.append(entry)
    _save_registry(registry)

    with open(meta_path, "w") as f:
        json.dump(entry, f, indent=2, default=str)

    return str(model_path)


def load_best_model() -> Optional[Dict[str, Any]]:
    registry = _load_registry()
    best = [r for r in registry if r.get("is_best")]
    if not best:
        if registry:
            best = [registry[-1]]
        else:
            return None
    entry = best[-1]
    path = Path(entry["model_path"])
    if not path.exists():
        # Check relative filename inside writable or bundled models dir
        alt_writable = WRITABLE_MODELS_DIR / path.name
        alt_bundled = MODELS_DIR / path.name
        if alt_writable.exists():
            path = alt_writable
        elif alt_bundled.exists():
            path = alt_bundled
        else:
            return None
    pipeline = joblib.load(path)
    return {"pipeline": pipeline, "metadata": entry}


def list_model_versions() -> list:
    return _load_registry()


def get_current_version() -> int:
    return len(_load_registry())
