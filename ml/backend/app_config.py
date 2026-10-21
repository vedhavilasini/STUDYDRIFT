"""Central configuration. Everything configurable is read from environment variables here."""

import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
ML_DIR = BACKEND_DIR.parent

# The eight model inputs, in the exact order used by train_random_forest.py.
FEATURE_NAMES = [
    "week",
    "mean_score",
    "deadline_miss_rate",
    "submission_count",
    "total_clicks",
    "active_days",
    "resource_diversity",
    "click_decay",
]


def _resolve_path(env_name: str, default: Path) -> Path:
    """Use the environment variable if set. Relative values are relative to the ml/ folder."""
    raw = os.getenv(env_name, "").strip()
    if not raw:
        return default
    path = Path(raw).expanduser()
    if not path.is_absolute():
        path = ML_DIR / path
    return path


MODEL_PATH = _resolve_path("MODEL_PATH", ML_DIR / "model" / "random_forest_model.pkl")
FEATURES_PATH = _resolve_path("FEATURES_PATH", ML_DIR / "model" / "feature_names.pkl")
DATASET_PATH = _resolve_path("DATASET_PATH", ML_DIR / "data" / "mabd_final_dataset.csv")
RESULTS_TABLE_PATH = _resolve_path("RESULTS_TABLE_PATH", ML_DIR / "data" / "final_results_table.csv")

LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()

# Vite's default dev address.
DEFAULT_ALLOWED_ORIGINS = "http://localhost:5173,http://127.0.0.1:5173"


def get_allowed_origins() -> list[str]:
    """Comma-separated list. Example: https://a.example.com,http://localhost:5173"""
    raw = os.getenv("ALLOWED_ORIGINS", "").strip() or DEFAULT_ALLOWED_ORIGINS
    return [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]