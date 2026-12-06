
import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import roc_auc_score

# Load dataset
df = pd.read_csv("data/mabd_final_dataset.csv")

# Use the same eight features as the existing backend
feature_names = [
    "week",
    "mean_score",
    "deadline_miss_rate",
    "submission_count",
    "total_clicks",
    "active_days",
    "resource_diversity",
    "click_decay"
]

X = df[feature_names]
y = df["dropout"]

# Split dataset
Xtr, Xte, ytr, yte = train_test_split(
    X, y,
    test_size=0.2,
    random_state=42,
    stratify=y
)

# Train smaller deployment model
model = RandomForestClassifier(
    n_estimators=100,
    min_samples_leaf=20,
    random_state=42,
    n_jobs=-1
)

model.fit(Xtr, ytr)

# Evaluate
predictions = model.predict_proba(Xte)[:, 1]
print("AUC:", roc_auc_score(yte, predictions))

# Save model and feature names
joblib.dump(model, "model/rf_deploy.pkl", compress=3)
joblib.dump(feature_names, "model/feature_names.pkl")

print("Deployment model saved successfully!")
