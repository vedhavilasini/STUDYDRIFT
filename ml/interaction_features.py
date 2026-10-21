
import pandas as pd

from project_paths import DATA_DIR

# Load datasets
student_vle = pd.read_csv(DATA_DIR / "studentVle.csv")
vle = pd.read_csv(DATA_DIR / "vle.csv")

# Merge VLE metadata
merged = pd.merge(
    student_vle,
    vle,
    on="id_site"
)

print("\nMERGED DATA")
print(merged.head())

# Convert date into weeks
merged["week"] = merged["date"] // 7

# -----------------------------------
# FEATURE 1: Weekly Total Clicks
# -----------------------------------

weekly_clicks = (
    merged
    .groupby(["id_student", "week"])["sum_click"]
    .sum()
    .reset_index()
)

weekly_clicks.rename(
    columns={"sum_click": "total_clicks"},
    inplace=True
)

# -----------------------------------
# FEATURE 2: Active Days
# -----------------------------------

active_days = (
    merged
    .groupby(["id_student", "week"])["date"]
    .nunique()
    .reset_index()
)

active_days.rename(
    columns={"date": "active_days"},
    inplace=True
)

# -----------------------------------
# FEATURE 3: Resource Diversity
# -----------------------------------

resource_diversity = (
    merged
    .groupby(["id_student", "week"])["activity_type"]
    .nunique()
    .reset_index()
)

resource_diversity.rename(
    columns={"activity_type": "resource_diversity"},
    inplace=True
)

# -----------------------------------
# Merge interaction features
# -----------------------------------

interaction_features = pd.merge(
    weekly_clicks,
    active_days,
    on=["id_student", "week"]
)

interaction_features = pd.merge(
    interaction_features,
    resource_diversity,
    on=["id_student", "week"]
)

# -----------------------------------
# FEATURE 4: Click Decay
# -----------------------------------

interaction_features = interaction_features.sort_values(
    by=["id_student", "week"]
)

interaction_features["previous_clicks"] = (
    interaction_features
    .groupby("id_student")["total_clicks"]
    .shift(1)
)

interaction_features["click_decay"] = (
    interaction_features["previous_clicks"]
    - interaction_features["total_clicks"]
)

# Replace NaN with 0
interaction_features["click_decay"] = (
    interaction_features["click_decay"]
    .fillna(0)
)

# Remove temporary column
interaction_features.drop(
    columns=["previous_clicks"],
    inplace=True
)

# -----------------------------------
# Display results
# -----------------------------------

print("\nFINAL INTERACTION FEATURES")
print(interaction_features.head())

# Save dataset
interaction_features.to_csv(
    DATA_DIR / "interaction_features.csv",
    index=False
)

print("\ninteraction_features.csv saved successfully!")
