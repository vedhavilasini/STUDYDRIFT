
import pandas as pd

from project_paths import DATA_DIR

# Load datasets
student_assessment = pd.read_csv(DATA_DIR / "studentAssessment.csv")
assessments = pd.read_csv(DATA_DIR / "assessments.csv")

# Merge datasets
merged = pd.merge(
    student_assessment,
    assessments,
    on="id_assessment"
)

print("\nMERGED DATA")
print(merged.head())

# Convert submission day to week
merged["week"] = merged["date_submitted"] // 7

# -------------------------------
# FEATURE 1: Mean Weekly Score
# -------------------------------

weekly_scores = (
    merged
    .groupby(["id_student", "week"])["score"]
    .mean()
    .reset_index()
)

weekly_scores.rename(
    columns={"score": "mean_score"},
    inplace=True
)

# -------------------------------
# FEATURE 2: Deadline Miss Rate
# -------------------------------

merged["deadline_missed"] = (
    merged["date_submitted"] > merged["date"]
).astype(int)

deadline_features = (
    merged
    .groupby(["id_student", "week"])["deadline_missed"]
    .mean()
    .reset_index()
)

deadline_features.rename(
    columns={"deadline_missed": "deadline_miss_rate"},
    inplace=True
)

# -------------------------------
# FEATURE 3: Submission Count
# -------------------------------

submission_features = (
    merged
    .groupby(["id_student", "week"])["id_assessment"]
    .count()
    .reset_index()
)

submission_features.rename(
    columns={"id_assessment": "submission_count"},
    inplace=True
)

# -------------------------------
# Merge all academic features
# -------------------------------

academic_features = pd.merge(
    weekly_scores,
    deadline_features,
    on=["id_student", "week"]
)

academic_features = pd.merge(
    academic_features,
    submission_features,
    on=["id_student", "week"]
)

# Display output
print("\nFINAL ACADEMIC FEATURES")
print(academic_features.head())

# Save dataset
academic_features.to_csv(
    DATA_DIR / "academic_features.csv",
    index=False
)

print("\nacademic_features.csv saved successfully!")
