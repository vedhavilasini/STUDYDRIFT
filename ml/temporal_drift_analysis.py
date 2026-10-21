import pandas as pd
import numpy as np
from project_paths import DATA_DIR


# -----------------------------------
# LOAD DATASET
# -----------------------------------

df = pd.read_csv(
    DATA_DIR / "mabd_final_dataset.csv"
)


# -----------------------------------
# CREATE TOTAL DRIFT SCORE
# -----------------------------------

# Simple combined drift score
df["total_drift"] = (
    df["deadline_miss_rate"]
    + abs(df["click_decay"])
    + (100 - df["mean_score"])
)


# -----------------------------------
# SORT FOR TEMPORAL ANALYSIS
# -----------------------------------

df = df.sort_values(
    by=["id_student", "week"]
)


# -----------------------------------
# DRIFT VELOCITY
# -----------------------------------

# Rolling 3-week drift trend
df["drift_velocity"] = (
    df.groupby("id_student")["total_drift"]
    .transform(
        lambda x: x.rolling(
            window=3,
            min_periods=1
        ).mean()
    )
)


# -----------------------------------
# RECOVERY DETECTION
# -----------------------------------

# Compare current vs previous drift
df["previous_drift"] = (
    df.groupby("id_student")["total_drift"]
    .shift(1)
)

df["recovery_detected"] = np.where(
    df["total_drift"] < df["previous_drift"],
    1,
    0
)

df["recovery_detected"] = (
    df["recovery_detected"]
    .fillna(0)
)


# -----------------------------------
# DRIFT TAXONOMY
# -----------------------------------

conditions = [
    (df["total_drift"] < 50),

    (
        (df["total_drift"] >= 50)
        &
        (df["drift_velocity"] < 80)
    ),

    (
        (df["total_drift"] >= 80)
        &
        (df["drift_velocity"] >= 80)
    ),

    (df["recovery_detected"] == 1)
]

categories = [
    "Stable",
    "Slow Decline",
    "Fast Collapse",
    "Recovery"
]

df["drift_category"] = np.select(
    conditions,
    categories,
    default="Slow Decline"
)


# -----------------------------------
# DISPLAY RESULTS
# -----------------------------------

print("\nTEMPORAL DRIFT ANALYSIS")

print(
    df[
        [
            "id_student",
            "week",
            "total_drift",
            "drift_velocity",
            "recovery_detected",
            "drift_category"
        ]
    ].head(20)
)


# -----------------------------------
# SAVE RESULTS
# -----------------------------------

df.to_csv(
    DATA_DIR / "temporal_drift_features.csv",
    index=False
)

print("\nTemporal drift features saved successfully!")