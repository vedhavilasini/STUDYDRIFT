import pandas as pd
from project_paths import DATA_DIR


# -----------------------------------
# LOAD DATASETS
# -----------------------------------

student_vle = pd.read_csv(DATA_DIR / "studentVle.csv")
vle = pd.read_csv(DATA_DIR / "vle.csv")


# -----------------------------------
# MERGE DATA
# -----------------------------------

merged = pd.merge(
    student_vle,
    vle,
    on="id_site"
)

# Convert to week
merged["week"] = merged["date"] // 7


# -----------------------------------
# SOCIAL DRIFT FEATURES
# -----------------------------------

# Select socially related activity types
social_types = [
    "forumng",
    "homepage",
    "subpage"
]

social_data = merged[
    merged["activity_type"].isin(social_types)
]

# Weekly social interaction count
social_features = (
    social_data
    .groupby(["id_student", "week"])["sum_click"]
    .sum()
    .reset_index()
)

social_features.rename(
    columns={"sum_click": "social_interaction_count"},
    inplace=True
)


# -----------------------------------
# SOCIAL DECAY
# -----------------------------------

social_features = social_features.sort_values(
    by=["id_student", "week"]
)

social_features["previous_social"] = (
    social_features
    .groupby("id_student")["social_interaction_count"]
    .shift(1)
)

social_features["social_decay"] = (
    social_features["previous_social"]
    - social_features["social_interaction_count"]
)

social_features["social_decay"] = (
    social_features["social_decay"]
    .fillna(0)
)

social_features.drop(
    columns=["previous_social"],
    inplace=True
)


# -----------------------------------
# RELATIVE BEHAVIORAL DEVIATION
# -----------------------------------

# Weekly total clicks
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

# Percentile ranking inside each week
weekly_clicks["click_percentile"] = (
    weekly_clicks
    .groupby("week")["total_clicks"]
    .rank(pct=True)
)


# -----------------------------------
# DISPLAY RESULTS
# -----------------------------------

print("\nSOCIAL DRIFT FEATURES")
print(social_features.head())

print("\nRELATIVE BEHAVIORAL FEATURES")
print(weekly_clicks.head())


# -----------------------------------
# SAVE FILES
# -----------------------------------

social_features.to_csv(
    DATA_DIR / "social_drift_features.csv",
    index=False
)

weekly_clicks.to_csv(
    DATA_DIR / "enhanced_interaction_features.csv",
    index=False
)

print("\nFiles saved successfully!")