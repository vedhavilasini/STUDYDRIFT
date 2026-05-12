from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from schemas import PredictRequest, PredictResponse, StudentRisk
from model_loader import model, feature_names
import pandas as pd
import numpy as np

app = FastAPI(
    title="StudyDrift API",
    description="Dropout risk prediction using MABD framework",
    version="1.0.0"
)

# Allow frontend (Yesh) to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

# -----------------------------------
# DRIFT CATEGORY LOGIC
# -----------------------------------

def get_drift_category(total_drift: float) -> str:
    if total_drift < 50:
        return "Stable"
    elif total_drift < 80:
        return "Slow Decline"
    else:
        return "Fast Collapse"

def get_intervention(drift_category: str, dropout_risk: float) -> str:
    if drift_category == "Fast Collapse" or dropout_risk >= 0.75:
        return "Immediate Instructor Contact"
    elif drift_category == "Slow Decline" or dropout_risk >= 0.5:
        return "Tutoring Referral"
    else:
        return "Regular Monitoring"

# -----------------------------------
# HEALTH CHECK
# -----------------------------------

@app.get("/health")
def health_check():
    return {"status": "ok", "model_loaded": model is not None}

# -----------------------------------
# PREDICT ENDPOINT
# -----------------------------------

@app.post("/predict", response_model=PredictResponse)
def predict(request: PredictRequest):
    try:
        input_data = {
            "week": request.week,
            "mean_score": request.mean_score,
            "deadline_miss_rate": request.deadline_miss_rate,
            "submission_count": request.submission_count,
            "total_clicks": request.total_clicks,
            "active_days": request.active_days,
            "resource_diversity": request.resource_diversity,
            "click_decay": request.click_decay
        }

        df = pd.DataFrame([input_data])[feature_names]

        dropout_risk = float(model.predict_proba(df)[0][1])
        prediction = int(model.predict(df)[0])

        total_drift = (
            request.deadline_miss_rate
            + abs(request.click_decay)
            + (100 - request.mean_score)
        )

        drift_category = get_drift_category(total_drift)
        intervention = get_intervention(drift_category, dropout_risk)

        return PredictResponse(
            student_id=request.student_id,
            dropout_risk=round(dropout_risk, 4),
            prediction=prediction,
            drift_category=drift_category,
            intervention=intervention
        )

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# -----------------------------------
# BATCH PREDICT FROM CSV
# -----------------------------------

@app.get("/students", response_model=list[StudentRisk])
def get_all_students():
    try:
        df = pd.read_csv("../data/mabd_final_dataset.csv")

        # Get latest week per student
        latest = df.sort_values("week").groupby("id_student").last().reset_index()

        feature_df = latest[feature_names]
        student_ids = latest["id_student"].tolist()

        probs = model.predict_proba(feature_df)[:, 1]

        results = []
        for sid, prob, (_, row) in zip(student_ids, probs, latest.iterrows()):
            total_drift = (
                row["deadline_miss_rate"]
                + abs(row["click_decay"])
                + (100 - row["mean_score"])
            )
            drift_category = get_drift_category(total_drift)
            intervention = get_intervention(drift_category, float(prob))

            results.append(StudentRisk(
                student_id=int(sid),
                dropout_risk=round(float(prob), 4),
                drift_category=drift_category,
                intervention=intervention
            ))

        # Sort by dropout risk descending
        results.sort(key=lambda x: x.dropout_risk, reverse=True)
        return results

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))