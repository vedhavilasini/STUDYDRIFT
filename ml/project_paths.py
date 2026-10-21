"""Shared paths for the StudyDrift ML pipeline."""

from pathlib import Path

# Absolute path to the ml/ directory
ML_DIR = Path(__file__).resolve().parent

# Main ML project directories
DATA_DIR = ML_DIR / "data"
MODEL_DIR = ML_DIR / "model"
BACKEND_DIR = ML_DIR / "backend"

# Helpful path for project-level documentation and configuration
PROJECT_ROOT = ML_DIR.parent