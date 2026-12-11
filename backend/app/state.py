"""
Central application state: holds loaded DataFrames and trained model in memory.
Acts as a singleton store accessed by all routers.
"""
import threading
from typing import Optional, Dict, Any
import pandas as pd

class AppState:
    def __init__(self):
        self._lock = threading.Lock()
        self.crop_df: Optional[pd.DataFrame] = None
        self.soil_df: Optional[pd.DataFrame] = None
        self.weather_df: Optional[pd.DataFrame] = None
        self.integrated_df: Optional[pd.DataFrame] = None
        self.integration_report: Optional[Dict] = None
        self.quality_reports: Optional[Dict] = None
        self.train_df: Optional[pd.DataFrame] = None
        self.val_df: Optional[pd.DataFrame] = None
        self.test_df: Optional[pd.DataFrame] = None
        self.split_info: Optional[Dict] = None
        self.training_results: Optional[Dict] = None
        self.pipeline = None
        self.best_model_name: Optional[str] = None
        self.feature_cols: Optional[list] = None
        self.global_importance: Optional[Dict] = None
        self.training_dist: Optional[Dict] = None
        self.is_training: bool = False
        self.training_progress: str = "idle"
        self.training_error: Optional[str] = None
        self.data_loaded: bool = False

    def reset_training(self):
        with self._lock:
            self.is_training = False
            self.training_progress = "idle"
            self.training_error = None

    def set_progress(self, msg: str):
        with self._lock:
            self.training_progress = msg

state = AppState()
