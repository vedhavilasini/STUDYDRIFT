"""StudyDrift API (FastAPI)."""

import logging
import platform
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal, Optional

# Make sibling modules (schemas.py, model_loader.py, ...) importable no matter
# where uvicorn is started from.
_BACKEND_DIR = Path(__file__).resolve().parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

import numpy as np
import pandas as pd
import sklearn
from fastapi import FastAPI, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from api_errors import ApiError
from app_config import LOG_LEVEL, get_allowed_origins
from model_loader import bundle, load_reference_results
from risk_logic import compute_total_drift, get_drift_category, get_intervention
from schemas import (
    DriftCategoryParam,
    InterventionParam,
    PredictRequest,
    PredictResponse,
    StudentRisk,
)
from student_store import store

# Sort options accepted by /students (defined here so schemas.py stays unchanged).
StudentSort = Literal["risk_desc", "risk_asc", "score_asc", "student_id"]

logging.basicConfig(
    level=getattr(logging, LOG_LEVEL, logging.INFO),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("studydrift.api")


# -----------------------------------
# STARTUP: load model + data once. Never crashes the API.
# -----------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    bundle.load()
    store.load_dataset()
    if bundle.is_available and store.dataset_loaded:
        store.score_students(bundle.model, bundle.feature_names)
    logger.info(
        "Startup complete: model_available=%s dataset_loaded=%s students_scored=%s",
        bundle.is_available,
        store.dataset_loaded,
        store.student_count if store.scored else 0,
    )
    yield


app = FastAPI(
    title="StudyDrift API",
    description="Dropout risk prediction using MABD framework",
    version="1.1.0",
    lifespan=lifespan,
)

# -----------------------------------
# CORS (from ALLOWED_ORIGINS)
# -----------------------------------
ALLOWED_ORIGINS = get_allowed_origins()
if "*" in ALLOWED_ORIGINS:
    logger.warning("ALLOWED_ORIGINS contains '*': any website can call this API.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
    expose_headers=["X-Total-Count", "X-Limit", "X-Offset"],
)


# -----------------------------------
# SAFE ERROR HANDLING
# -----------------------------------
@app.exception_handler(ApiError)
async def api_error_handler(request: Request, exc: ApiError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message, "code": exc.code})


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    problems = []
    for err in exc.errors():
        location = [str(p) for p in err.get("loc", ()) if p not in ("body", "query", "path")]
        problems.append({"field": ".".join(location) or "request", "message": str(err.get("msg", "Invalid value"))})
    summary = "; ".join(f"{p['field']}: {p['message']}" for p in problems) or "Invalid request."
    return JSONResponse(
        status_code=422,
        content={"detail": f"Invalid request. {summary}", "code": "validation_error", "errors": problems},
    )


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception):
    logger.error("Unhandled error on %s %s", request.method, request.url.path, exc_info=exc)
    return JSONResponse(status_code=500, content={"detail": "Internal server error.", "code": "internal_error"})


def require_model() -> None:
    if not bundle.is_available:
        raise ApiError(503, "model_unavailable", "The prediction model is not available on the server.")


def require_scored_students() -> None:
    if not store.dataset_loaded:
        raise ApiError(503, "dataset_unavailable", "The student dataset is not available on the server.")
    if not bundle.is_available:
        raise ApiError(503, "model_unavailable", "The prediction model is not available on the server.")
    if not store.scored:
        raise ApiError(503, "scores_unavailable", "Student risk scores could not be computed on the server.")


# -----------------------------------
# HEALTH CHECK: API status and model status are separate
# -----------------------------------
@app.get("/health")
def health_check():
    return {
        "status": "ok",  # the API process is running
        "model_loaded": bundle.is_available,
        "model_status": "loaded" if bundle.is_available else "unavailable",
        "model_error": bundle.error_code,
        "dataset_loaded": store.dataset_loaded,
        "dataset_error": store.dataset_error,
        "students_scored": store.student_count if store.scored else 0,
        "scoring_error": store.scoring_error,
    }


# -----------------------------------
# PREDICT
# -----------------------------------
@app.post("/predict", response_model=PredictResponse)
def predict(request: PredictRequest):
    require_model()
    try:
        input_data = {
            "week": request.week,
            "mean_score": request.mean_score,
            "deadline_miss_rate": request.deadline_miss_rate,
            "submission_count": request.submission_count,
            "total_clicks": request.total_clicks,
            "active_days": request.active_days,
            "resource_diversity": request.resource_diversity,
            "click_decay": request.click_decay,
        }
        df = pd.DataFrame([input_data])[bundle.feature_names]

        dropout_risk = float(bundle.model.predict_proba(df)[0][1])
        prediction = int(bundle.model.predict(df)[0])

        total_drift = compute_total_drift(request.deadline_miss_rate, request.click_decay, request.mean_score)
        drift_category = get_drift_category(total_drift)
        intervention = get_intervention(drift_category, dropout_risk)

        return PredictResponse(
            student_id=request.student_id,
            dropout_risk=round(dropout_risk, 4),
            prediction=prediction,
            drift_category=drift_category,
            intervention=intervention,
            total_drift=round(float(total_drift), 4),
        )
    except ApiError:
        raise
    except Exception:
        logger.exception("Prediction failed for student_id=%s", request.student_id)
        raise ApiError(500, "prediction_failed", "The prediction could not be completed.")


# -----------------------------------
# STUDENTS (cached; optional pagination, filters, search and sorting)
# -----------------------------------
@app.get("/students", response_model=list[StudentRisk])
def get_students(
    response: Response,
    limit: Optional[int] = Query(None, ge=1, le=1000, description="Page size. Omit to return all students."),
    offset: int = Query(0, ge=0, description="Number of students to skip."),
    min_risk: Optional[float] = Query(None, ge=0, le=1, description="Minimum dropout_risk."),
    max_risk: Optional[float] = Query(None, ge=0, le=1, description="Maximum dropout_risk."),
    drift_category: Optional[DriftCategoryParam] = Query(None),
    intervention: Optional[InterventionParam] = Query(None),
    search: Optional[str] = Query(None, max_length=20, description="Partial match on the student id."),
    sort: StudentSort = Query("risk_desc"),
):
    require_scored_students()
    if min_risk is not None and max_risk is not None and min_risk > max_risk:
        raise ApiError(422, "invalid_range", "min_risk must not be greater than max_risk.")
    try:
        total, items = store.query(
            min_risk=min_risk,
            max_risk=max_risk,
            drift_category=drift_category,
            intervention=intervention,
            search=search,
            sort=sort,
            limit=limit,
            offset=offset,
        )
    except Exception:
        logger.exception("Listing students failed")
        raise ApiError(500, "students_failed", "Students could not be listed.")

    response.headers["X-Total-Count"] = str(total)
    response.headers["X-Limit"] = str(limit) if limit is not None else "all"
    response.headers["X-Offset"] = str(offset)
    return items


@app.get("/students/{student_id}", response_model=StudentRisk)
def get_student(student_id: int):
    require_scored_students()
    record = store.get_student(student_id)
    if record is None:
        raise ApiError(404, "student_not_found", f"No student with id {student_id} in the dataset.")
    return record


# -----------------------------------
# ANALYTICS
# -----------------------------------
@app.get("/analytics/summary")
def analytics_summary():
    if not store.dataset_loaded:
        raise ApiError(503, "dataset_unavailable", "The student dataset is not available on the server.")
    try:
        return store.summary()
    except Exception:
        logger.exception("Building analytics summary failed")
        raise ApiError(500, "analytics_failed", "The analytics summary could not be built.")


# -----------------------------------
# MODEL INFO
# -----------------------------------
@app.get("/model-info")
def model_info():
    try:
        return {
            "model_available": bundle.is_available,
            "model_error": bundle.error_code,
            "model": bundle.info() if bundle.is_available else None,
            "runtime": {
                "python": platform.python_version(),
                "scikit_learn": sklearn.__version__,
                "numpy": np.__version__,
                "pandas": pd.__version__,
            },
            "dataset_label_definition": (
                "dropout = 1 if final_result is 'Withdrawn' or 'Fail', otherwise 0 "
                "(from ml/build_mabd_dataset.py)."
            ),
            "metrics": {
                "saved_model_metrics": {
                    "status": "unavailable",
                    "detail": "No evaluation metrics for random_forest_model.pkl are stored in the project files.",
                },
                "unverified_reference_results": {
                    "source_file": "final_results_table.csv (written by generate_final_visuals.py)",
                    "warning": (
                        "Produced by a separate in-memory training run. Not verified to describe the saved "
                        "random_forest_model.pkl. Do not present as this model's accuracy."
                    ),
                    "results": load_reference_results(),
                },
            },
            "known_limitations": [
                "Train/test splits in the training scripts are random by row, not by student, so rows of the same student can appear in both sets.",
                "Student risk scores are computed on dataset rows, about 80% of which were probably in the training split; they are not out-of-sample estimates.",
                "The dataset contains duplicate student/week rows and conflicting dropout labels; these have not been corrected.",
            ],
        }
    except Exception:
        logger.exception("Building model info failed")
        raise ApiError(500, "model_info_failed", "Model information could not be built.")