from pydantic import BaseModel

# -----------------------------------
# REQUEST SCHEMA
# -----------------------------------

class PredictRequest(BaseModel):
    student_id: int
    week: float
    mean_score: float
    deadline_miss_rate: float
    submission_count: float
    total_clicks: float
    active_days: float
    resource_diversity: float
    click_decay: float

    class Config:
        json_schema_extra = {
            "example": {
                "student_id": 6516,
                "week": 7,
                "mean_score": 60.0,
                "deadline_miss_rate": 0.0,
                "submission_count": 3,
                "total_clicks": 250,
                "active_days": 5,
                "resource_diversity": 4,
                "click_decay": -37.0
            }
        }

# -----------------------------------
# RESPONSE SCHEMAS
# -----------------------------------

class PredictResponse(BaseModel):
    student_id: int
    dropout_risk: float
    prediction: int              # 0 = safe, 1 = at risk
    drift_category: str
    intervention: str

class StudentRisk(BaseModel):
    student_id: int
    dropout_risk: float
    drift_category: str
    intervention: str