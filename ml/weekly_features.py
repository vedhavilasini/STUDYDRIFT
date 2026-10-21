
import pandas as pd

from project_paths import DATA_DIR

# Load dataset
student_vle = pd.read_csv(DATA_DIR / "studentVle.csv")

# Show first rows
print("\nORIGINAL DATA")
print(student_vle.head())

# Convert days into weeks
student_vle["week"] = student_vle["date"] // 7

# Aggregate weekly clicks
weekly_clicks = (
    student_vle
    .groupby(["id_student", "week"])["sum_click"]
    .sum()
    .reset_index()
)

# Active days per week
active_days = (
    student_vle
    .groupby(["id_student", "week"])["date"]
    .nunique()
    .reset_index()
)

active_days.rename(columns={"date": "active_days"}, inplace=True)

# Merge features
weekly_features = pd.merge(
    weekly_clicks.rename(columns={"sum_click": "total_clicks"}),
    active_days,
    on=["id_student", "week"]
)

print("\nFINAL WEEKLY FEATURES")
print(weekly_features.head())

# Save updated dataset
weekly_features.to_csv(
    DATA_DIR / "weekly_features.csv",
    index=False
)

print("\nweekly_features.csv saved successfully!")

# Rename column
weekly_clicks.rename(columns={"sum_click": "total_clicks"}, inplace=True)

# Show result
print("\nWEEKLY FEATURES")
print(weekly_clicks.head())

# Save dataset
weekly_clicks.to_csv(
    DATA_DIR / "weekly_clicks.csv",
    index=False
)

print("\nweekly_clicks.csv saved successfully!")
