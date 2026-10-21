import pandas as pd
import numpy as np

from scipy.stats import chi2_contingency
from project_paths import DATA_DIR


# -----------------------------------
# LOAD DATASET
# -----------------------------------

df = pd.read_csv(
    DATA_DIR / "temporal_drift_features.csv"
)


# -----------------------------------
# DEFINE DRIFT SCORES
# -----------------------------------

# Academic Drift
df["academic_drift"] = (
    df["deadline_miss_rate"]
    + (100 - df["mean_score"])
)

# Interaction Drift
df["interaction_drift"] = (
    abs(df["click_decay"])
    + (10 - df["active_days"])
)


# -----------------------------------
# HIGH / LOW THRESHOLDS
# -----------------------------------

academic_threshold = (
    df["academic_drift"].median()
)

interaction_threshold = (
    df["interaction_drift"].median()
)


# -----------------------------------
# DRIFT QUADRANTS
# -----------------------------------

def assign_quadrant(row):

    academic_high = (
        row["academic_drift"]
        >= academic_threshold
    )

    interaction_high = (
        row["interaction_drift"]
        >= interaction_threshold
    )

    if academic_high and interaction_high:
        return "High Academic + High Interaction"

    elif academic_high and not interaction_high:
        return "High Academic + Low Interaction"

    elif not academic_high and interaction_high:
        return "Low Academic + High Interaction"

    else:
        return "Low Academic + Low Interaction"


df["drift_quadrant"] = df.apply(
    assign_quadrant,
    axis=1
)


# -----------------------------------
# CHI-SQUARE VALIDATION
# -----------------------------------

contingency_table = pd.crosstab(
    df["drift_quadrant"],
    df["dropout"]
)

chi2, p, dof, expected = chi2_contingency(
    contingency_table
)

print("\nCHI-SQUARE TEST RESULTS")
print(f"Chi2 Statistic: {chi2:.4f}")
print(f"P-Value: {p:.6f}")

if p < 0.05:
    print(
        "Significant relationship between drift quadrants and dropout."
    )
else:
    print(
        "No statistically significant relationship found."
    )


# -----------------------------------
# INTERVENTION TAGGING
# -----------------------------------

def assign_intervention(row):

    quadrant = row["drift_quadrant"]

    category = row["drift_category"]

    if category == "Recovery":
        return "Passive Monitoring"

    if category == "Fast Collapse":
        return "Immediate Instructor Contact"

    if quadrant == "High Academic + Low Interaction":
        return "Tutoring Referral"

    if quadrant == "Low Academic + High Interaction":
        return "Engagement Nudges"

    if "social_decay" in row.index:
        if row["social_decay"] > 20:
            return "Peer Discussion Encouragement"

    return "Regular Monitoring"


df["intervention_tag"] = df.apply(
    assign_intervention,
    axis=1
)


# -----------------------------------
# DISPLAY RESULTS
# -----------------------------------

print("\nDRIFT QUADRANT ANALYSIS")

print(
    df[
        [
            "id_student",
            "week",
            "drift_quadrant",
            "drift_category",
            "intervention_tag"
        ]
    ].head(20)
)


# -----------------------------------
# SAVE RESULTS
# -----------------------------------

df.to_csv(
    DATA_DIR / "quadrant_analysis.csv",
    index=False
)

df[
    [
        "id_student",
        "week",
        "intervention_tag"
    ]
].to_csv(
    DATA_DIR / "intervention_tags.csv",
    index=False
)

print("\nFiles saved successfully!")