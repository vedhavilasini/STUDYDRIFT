"""Loads the saved model and feature names WITHOUT crashing the API if they are unusable."""

import csv
import logging
import warnings
from typing import Any, Optional

import joblib

from app_config import FEATURE_NAMES, FEATURES_PATH, MODEL_PATH, RESULTS_TABLE_PATH

logger = logging.getLogger("studydrift.model")


class ModelBundle:
    def __init__(self) -> None:
        self.model: Optional[Any] = None
        self.feature_names: Optional[list[str]] = None
        self.error_code: Optional[str] = None  # short, safe code shown in /health
        self.load_warnings: list[str] = []

    @property
    def is_available(self) -> bool:
        return self.model is not None and self.feature_names is not None

    def _fail(self, code: str, message: str) -> None:
        self.model = None
        self.feature_names = None
        self.error_code = code
        logger.error("Model unavailable (%s): %s", code, message)

    def load(self) -> None:
        self.model = None
        self.feature_names = None
        self.error_code = None
        self.load_warnings = []

        if not MODEL_PATH.is_file():
            self._fail("model_file_not_found", f"Model file not found: {MODEL_PATH}")
            return
        if not FEATURES_PATH.is_file():
            self._fail("features_file_not_found", f"Feature names file not found: {FEATURES_PATH}")
            return

        try:
            with warnings.catch_warnings(record=True) as caught:
                warnings.simplefilter("always")
                model = joblib.load(MODEL_PATH)
                names = joblib.load(FEATURES_PATH)
            messages = sorted({f"{w.category.__name__}: {str(w.message)[:300]}" for w in caught})
            self.load_warnings = messages[:5]
            for message in self.load_warnings:
                logger.warning("While loading model: %s", message)
        except Exception:
            logger.exception("Failed to load model artifacts")
            self._fail("model_load_failed", "joblib could not load the model or feature names")
            return

        # Sanity checks: refuse a model that does not match the API's eight features.
        names = list(names)
        if names != FEATURE_NAMES:
            self._fail("feature_names_mismatch", f"Saved feature names {names} != expected {FEATURE_NAMES}")
            return
        if not hasattr(model, "predict_proba"):
            self._fail("model_invalid", "Loaded object has no predict_proba")
            return
        try:
            classes = [int(c) for c in getattr(model, "classes_", [])]
        except Exception:
            classes = []
        if classes != [0, 1]:
            self._fail("model_classes_unexpected", f"Model classes are {classes}, expected [0, 1]")
            return
        n_in = getattr(model, "n_features_in_", None)
        if n_in is not None and n_in != len(FEATURE_NAMES):
            self._fail("model_feature_count_mismatch", f"Model expects {n_in} features")
            return
        fitted_names = getattr(model, "feature_names_in_", None)
        if fitted_names is not None and list(fitted_names) != FEATURE_NAMES:
            self._fail("model_feature_names_mismatch", "Model was fitted with different feature names")
            return

        self.model = model
        self.feature_names = names
        logger.info("Model loaded: %s with features %s", type(model).__name__, names)

    def info(self) -> dict:
        """Metadata that can be read reliably from the loaded model and its file."""
        model = self.model
        estimators = getattr(model, "estimators_", None)
        return {
            "model_type": type(model).__name__,
            "n_estimators": len(estimators) if estimators is not None else None,
            "n_features": len(self.feature_names or []),
            "feature_names": list(self.feature_names or []),
            "classes": [int(c) for c in model.classes_],
            "model_file_name": MODEL_PATH.name,
            "model_file_size_mb": round(MODEL_PATH.stat().st_size / (1024 * 1024), 1),
            "load_warnings": list(self.load_warnings),
        }


bundle = ModelBundle()


def load_reference_results() -> Optional[list[dict]]:
    """Reads data/final_results_table.csv if present. NOT guaranteed to describe the saved model."""
    if not RESULTS_TABLE_PATH.is_file():
        return None
    try:
        with open(RESULTS_TABLE_PATH, newline="", encoding="utf-8") as handle:
            return [{"model": row["Model"], "auc": float(row["AUC"])} for row in csv.DictReader(handle)]
    except Exception:
        logger.exception("Could not read results table")
        return None