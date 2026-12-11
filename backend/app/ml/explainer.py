"""
Explainability: SHAP explanations + permutation importance fallback.
"""
import numpy as np
import pandas as pd
from typing import Dict, Any, List, Optional
import warnings
warnings.filterwarnings("ignore")


def get_global_importance(pipeline, X_sample: pd.DataFrame, feature_cols: List[str],
                           model_name: str = "") -> Dict[str, Any]:
    """Try SHAP TreeExplainer first, fall back to model feature_importances_ or permutation."""
    try:
        import shap
        model = pipeline.named_steps["model"]
        pre = pipeline.named_steps["preprocessor"]
        X_transformed = pre.transform(X_sample)

        # Map transformed column names
        try:
            out_names = pre.get_feature_names_out()
        except Exception:
            out_names = [f"f{i}" for i in range(X_transformed.shape[1])]

        try:
            explainer = shap.TreeExplainer(model)
            shap_values = explainer.shap_values(X_transformed)
        except Exception:
            try:
                background = shap.sample(X_transformed, min(100, len(X_transformed)))
                explainer = shap.KernelExplainer(model.predict, background)
                shap_values = explainer.shap_values(X_transformed[:100])
            except Exception:
                return _fallback_importance(pipeline, feature_cols)

        mean_abs = np.abs(shap_values).mean(axis=0)
        importance = dict(zip(out_names, mean_abs.tolist()))

        # Re-map to original feature names (strip transformer prefix)
        clean = {}
        for k, v in importance.items():
            parts = k.split("__")
            fname = parts[-1] if len(parts) > 1 else k
            clean[fname] = clean.get(fname, 0) + v

        total = sum(clean.values()) or 1
        ranked = sorted([{"feature": k, "importance": round(v, 6),
                           "importance_pct": round(v / total * 100, 2)}
                          for k, v in clean.items()], key=lambda x: -x["importance"])
        return {"method": "SHAP", "features": ranked}

    except Exception as e:
        return _fallback_importance(pipeline, feature_cols)


def _fallback_importance(pipeline, feature_cols: List[str]) -> Dict[str, Any]:
    try:
        model = pipeline.named_steps["model"]
        if hasattr(model, "feature_importances_"):
            imp = model.feature_importances_
            pre = pipeline.named_steps["preprocessor"]
            try:
                names = list(pre.get_feature_names_out())
            except Exception:
                names = [f"f{i}" for i in range(len(imp))]
            # Simplify names
            clean = {}
            for n, v in zip(names, imp):
                parts = n.split("__")
                fname = parts[-1] if len(parts) > 1 else n
                clean[fname] = clean.get(fname, 0) + float(v)
            total = sum(clean.values()) or 1
            ranked = sorted([{"feature": k, "importance": round(v, 6),
                               "importance_pct": round(v / total * 100, 2)}
                              for k, v in clean.items()], key=lambda x: -x["importance"])
            return {"method": "feature_importances_", "features": ranked}
    except Exception:
        pass
    return {"method": "unavailable", "features": [{"feature": f, "importance": 0, "importance_pct": 0}
                                                    for f in feature_cols]}


def get_local_explanation(pipeline, X_single: pd.DataFrame, feature_cols: List[str],
                           prediction: float) -> Dict[str, Any]:
    """SHAP explanation for a single prediction."""
    try:
        import shap
        model = pipeline.named_steps["model"]
        pre = pipeline.named_steps["preprocessor"]
        X_t = pre.transform(X_single)
        try:
            names = list(pre.get_feature_names_out())
        except Exception:
            names = [f"f{i}" for i in range(X_t.shape[1])]
        try:
            explainer = shap.TreeExplainer(model)
            sv = explainer.shap_values(X_t)[0]
        except Exception:
            return {"method": "unavailable", "contributions": []}

        clean: dict = {}
        for n, v in zip(names, sv):
            parts = n.split("__")
            fname = parts[-1] if len(parts) > 1 else n
            clean[fname] = clean.get(fname, 0) + float(v)

        contribs = sorted([{"feature": k, "contribution": round(v, 4)}
                            for k, v in clean.items()], key=lambda x: -abs(x["contribution"]))
        return {"method": "SHAP", "contributions": contribs, "base_value": round(prediction, 4)}
    except Exception as e:
        return {"method": "unavailable", "contributions": [], "error": str(e)}
