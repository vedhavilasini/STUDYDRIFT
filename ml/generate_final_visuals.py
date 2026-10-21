import pandas as pd
import matplotlib.pyplot as plt

from project_paths import DATA_DIR

from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier

from sklearn.metrics import (
    roc_curve,
    roc_auc_score,
    confusion_matrix,
    ConfusionMatrixDisplay
)


# -----------------------------------
# LOAD DATA
# -----------------------------------

df = pd.read_csv(
    DATA_DIR / "mabd_final_dataset.csv"
)

X = df.drop(columns=["dropout"])

X = X.drop(columns=["id_student"], errors="ignore")

y = df["dropout"]


# -----------------------------------
# SPLIT DATA
# -----------------------------------

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    random_state=42,
    stratify=y
)


# -----------------------------------
# TRAIN MODELS
# -----------------------------------

lr_model = LogisticRegression(max_iter=1000)

rf_model = RandomForestClassifier(
    n_estimators=100,
    random_state=42
)

lr_model.fit(X_train, y_train)

rf_model.fit(X_train, y_train)


# -----------------------------------
# PREDICTIONS
# -----------------------------------

lr_probs = lr_model.predict_proba(X_test)[:, 1]

rf_probs = rf_model.predict_proba(X_test)[:, 1]


# -----------------------------------
# ROC CURVE
# -----------------------------------

lr_fpr, lr_tpr, _ = roc_curve(
    y_test,
    lr_probs
)

rf_fpr, rf_tpr, _ = roc_curve(
    y_test,
    rf_probs
)

lr_auc = roc_auc_score(y_test, lr_probs)

rf_auc = roc_auc_score(y_test, rf_probs)

plt.figure(figsize=(8, 6))

plt.plot(
    lr_fpr,
    lr_tpr,
    label=f"Logistic Regression AUC = {lr_auc:.2f}"
)

plt.plot(
    rf_fpr,
    rf_tpr,
    label=f"Random Forest AUC = {rf_auc:.2f}"
)

plt.xlabel("False Positive Rate")
plt.ylabel("True Positive Rate")

plt.title("ROC Curve Comparison")

plt.legend()

plt.tight_layout()

plt.savefig(DATA_DIR / "roc_curve.png")

print("ROC curve saved!")


# -----------------------------------
# CONFUSION MATRIX
# -----------------------------------

rf_predictions = rf_model.predict(X_test)

cm = confusion_matrix(
    y_test,
    rf_predictions
)

disp = ConfusionMatrixDisplay(
    confusion_matrix=cm
)

disp.plot()

plt.title("Random Forest Confusion Matrix")

plt.tight_layout()

plt.savefig(DATA_DIR / "confusion_matrix.png")

print("Confusion matrix saved!")


# -----------------------------------
# FEATURE IMPORTANCE
# -----------------------------------

importance_df = pd.DataFrame({
    "Feature": X.columns,
    "Importance": rf_model.feature_importances_
})

importance_df = importance_df.sort_values(
    by="Importance",
    ascending=True
)

plt.figure(figsize=(10, 6))

plt.barh(
    importance_df["Feature"],
    importance_df["Importance"]
)

plt.xlabel("Importance")

plt.title("MABD Feature Importance")

plt.tight_layout()

plt.savefig(DATA_DIR / "final_feature_importance.png")

print("Feature importance graph saved!")


# -----------------------------------
# MODEL COMPARISON GRAPH
# -----------------------------------

models = [
    "Logistic Regression",
    "Random Forest"
]

auc_scores = [
    lr_auc,
    rf_auc
]

plt.figure(figsize=(7, 5))

plt.bar(
    models,
    auc_scores
)

plt.ylabel("AUC-ROC")

plt.title("Model Comparison")

plt.tight_layout()

plt.savefig(DATA_DIR / "model_comparison.png")

print("Model comparison graph saved!")


# -----------------------------------
# FINAL RESULTS TABLE
# -----------------------------------

results_df = pd.DataFrame({
    "Model": models,
    "AUC": auc_scores
})

print("\nFINAL RESULTS")
print(results_df)

results_df.to_csv(
    DATA_DIR / "final_results_table.csv",
    index=False
)

print("\nFinal results table saved!")