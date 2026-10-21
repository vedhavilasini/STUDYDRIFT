# StudyDrift API (`ml/backend/`)

FastAPI service that serves the saved Random Forest model and the MABD dataset.

## Files

| File | Purpose |
|---|---|
| `main.py` | Routes, CORS, error handling |
| `schemas.py` | Request/response models and validation bounds |
| `model_loader.py` | Safe model loading |
| `student_store.py` | Cached dataset and per-student scores |
| `risk_logic.py` | Drift categories and interventions (heuristics) |
| `app_config.py` | Paths and environment variables |
| `api_errors.py` | Safe error type |

## Required files

* `ml/model/random_forest_model.pkl` and `ml/model/feature_names.pkl`
* `ml/data/mabd_final_dataset.csv`
* Optional: `ml/data/final_results_table.csv` (shown only as unverified reference data)

## Environment variables (all optional)

| Variable | Default | Meaning |
|---|---|---|
| `MODEL_PATH` | `ml/model/random_forest_model.pkl` | Model file |
| `FEATURES_PATH` | `ml/model/feature_names.pkl` | Feature names file |
| `DATASET_PATH` | `ml/data/mabd_final_dataset.csv` | Dataset |
| `RESULTS_TABLE_PATH` | `ml/data/final_results_table.csv` | Reference results |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated origins, with scheme and port, no trailing slash |
| `LOG_LEVEL` | `INFO` | Logging level |

Relative paths are resolved relative to the `ml/` folder.

## Start

```powershell
cd ml
.\.venv\Scripts\Activate.ps1
cd backend
uvicorn main:app --host 127.0.0.1 --port 8000
```

Interactive docs: `http://127.0.0.1:8000/docs`.

## Endpoints

* `GET /health`: `status`, `model_loaded`, `model_error`, `dataset_loaded`, `students_scored`. Always HTTP 200.
* `POST /predict`: `student_id` plus the 8 features. Returns `dropout_risk` and `prediction` (model),
  `drift_category` and `total_drift` (heuristics), `intervention` (rule).
* `GET /students`: array. Query: `limit` (1-1000; omit for all), `offset`, `min_risk`, `max_risk`,
  `drift_category`, `intervention`, `sort` (`risk_desc`, `risk_asc`, `student_id`).
  Headers: `X-Total-Count`, `X-Limit`, `X-Offset`.
* `GET /students/{student_id}`: one student, or 404.
* `GET /analytics/summary`: dataset stats, data-quality counts, weekly averages, counts by category.
* `GET /model-info`: availability, model type, features, file size, runtime versions, limitations.

## Model-unavailable behavior

The API starts even if the model or dataset cannot be loaded; `/health` reports it.
`/predict`, `/students` and `/students/{id}` return HTTP 503 with a `code`.
Every error body has a string `detail` and a `code`; internals appear only in server logs.

## Known limitations

* No evaluation metrics are stored for the saved model.
* Training scripts split rows randomly, not by student.
* Risk scores are computed on dataset rows, many of which were probably in the training split.
* The dataset has duplicate student/week rows and conflicting labels; they are reported in
  `/analytics/summary` but not corrected. For several rows at a student's latest week, the last
  row in file order is used.
* `drift_category` and `total_drift` are heuristics, not model output. Thresholds (50/80, 0.75/0.5)
  need team approval before any change.