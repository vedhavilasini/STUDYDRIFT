from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

DriftCategoryParam = Literal["Stable", "Slow Decline", "Fast Collapse"]
InterventionParam = Literal["Immediate Instructor Contact", "Tutoring Referral", "Regular Monitoring"]
SortParam = Literal["risk_desc", "risk_asc", "student_id"]


# -----------------------------------
# REQUEST SCHEMA
# -----------------------------------
class PredictRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "student_id": 6516,
                "week": 7,
                "mean_score": 60.0,
                "deadline_miss_rate": 0.0,
                "submission_count": 3,
                "total_clicks": 250,
                "active_days": 5,
                "resource_diversity": 4,
                "click_decay": -37.0,
            }
        }
    )

    student_id: int = Field(..., ge=1)
    week: float = Field(..., ge=-52, le=52, allow_inf_nan=False)
    mean_score: float = Field(..., ge=0, le=100, allow_inf_nan=False)
    deadline_miss_rate: float = Field(..., ge=0, le=1, allow_inf_nan=False)
    submission_count: float = Field(..., ge=0, le=100, allow_inf_nan=False)
    total_clicks: float = Field(..., ge=0, le=100000, allow_inf_nan=False)
    active_days: float = Field(..., ge=0, le=7, allow_inf_nan=False)
    resource_diversity: float = Field(..., ge=0, le=20, allow_inf_nan=False)
    click_decay: float = Field(..., ge=-100000, le=100000, allow_inf_nan=False)


# -----------------------------------
# RESPONSE SCHEMAS
# -----------------------------------
class PredictResponse(BaseModel):
    student_id: int
    dropout_risk: float = Field(..., description="MODEL output: predicted probability of dropout (0 to 1).")
    prediction: int = Field(..., description="MODEL output: 0 = safe, 1 = at risk.")
    drift_category: str = Field(..., description="HEURISTIC from total_drift alone, not a model prediction.")
    intervention: str = Field(..., description="Rule combining drift_category (heuristic) and dropout_risk (model).")
    total_drift: float = Field(..., description="HEURISTIC: deadline_miss_rate + abs(click_decay) + (100 - mean_score).")


class StudentRisk(BaseModel):
    student_id: int
    dropout_risk: float = Field(..., description="MODEL output: predicted probability of dropout (0 to 1).")
    drift_category: str = Field(..., description="HEURISTIC from total_drift alone, not a model prediction.")
    intervention: str = Field(..., description="Rule combining drift_category (heuristic) and dropout_risk (model).")
    total_drift: float = Field(..., description="HEURISTIC drift score.")
    last_week: int = Field(..., description="Latest 'week' value found for this student in the dataset.")
    mean_score: float
    deadline_miss_rate: float
    submission_count: int
    total_clicks: int
    active_days: int
    resource_diversity: int
    click_decay: float = Field(..., description="Previous week's clicks minus this week's clicks (positive = decline).")