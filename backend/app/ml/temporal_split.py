"""
Temporal train/validation/test split.
NEVER uses random splits — agricultural data is temporal.
"""
import pandas as pd
import numpy as np
from typing import Tuple, Dict, Any
from app.config import TEMPORAL_SPLIT


def temporal_split(df: pd.DataFrame,
                   year_col: str = "Crop_Year",
                   train_pct: float = None,
                   val_pct: float = None) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, Dict[str, Any]]:
    train_pct = train_pct or TEMPORAL_SPLIT["train_pct"]
    val_pct = val_pct or TEMPORAL_SPLIT["val_pct"]

    years = sorted(df[year_col].dropna().unique())
    n = len(years)
    if n < 3:
        raise ValueError(f"Need at least 3 distinct years; found {n}")

    n_train = max(1, int(np.floor(n * train_pct)))
    n_val = max(1, int(np.floor(n * val_pct)))
    n_test = n - n_train - n_val
    if n_test < 1:
        n_train -= 1
        n_test = 1

    train_years = years[:n_train]
    val_years = years[n_train: n_train + n_val]
    test_years = years[n_train + n_val:]

    train_df = df[df[year_col].isin(train_years)].copy()
    val_df = df[df[year_col].isin(val_years)].copy()
    test_df = df[df[year_col].isin(test_years)].copy()

    split_info = {
        "total_years": n,
        "train_years": [int(y) for y in train_years],
        "val_years": [int(y) for y in val_years],
        "test_years": [int(y) for y in test_years],
        "train_samples": len(train_df),
        "val_samples": len(val_df),
        "test_samples": len(test_df),
        "strategy": "Temporal (chronological) split — no random shuffling. "
                    "The model is evaluated on future historical years relative to its training period "
                    "to reduce temporal leakage.",
    }
    return train_df, val_df, test_df, split_info
