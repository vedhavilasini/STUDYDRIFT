import pandas as pd
import matplotlib.pyplot as plt
import shap

from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    roc_auc_score
)

# -----------------------------------
# LOAD DATASET
# -----------------------------------

df = pd.read_csv("data/mabd_final_dataset.csv")

print("\nDATASET PREVIEW")
print(df.head())

# -----------------------------------
# FEATURES AND TARGET
# -----------------------------------

X = df.drop(columns=["dropout"])

X = X.drop(columns=["id_student"], errors="ignore")

y = df["dropout"]

# -----------------------------------
# TRAIN TEST SPLIT
# -----------------------------------

X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    random_state=42,
    stratify=y
)

# -----------------------------------
# RANDOM FOREST MODEL
# -----------------------------------

model = RandomForestClassifier(
    n_estimators=100,
    random_state=42
)

model.fit(X_train, y_train)

# -----------------------------------
# PREDICTIONS
# -----------------------------------

y_pred = model.predict(X_test)

y_prob = model.predict_proba(X_test)[:, 1]

# -----------------------------------
# EVALUATION
# -----------------------------------

accuracy = accuracy_score(y_test, y_pred)

auc = roc_auc_score(y_test, y_prob)

print("\nRANDOM FOREST RESULTS")
print(f"Accuracy: {accuracy:.4f}")
print(f"AUC-ROC: {auc:.4f}")

print("\nCONFUSION MATRIX")
print(confusion_matrix(y_test, y_pred))

print("\nCLASSIFICATION REPORT")
print(classification_report(y_test, y_pred))

# -----------------------------------
# FEATURE IMPORTANCE
# -----------------------------------

importance_df = pd.DataFrame({
    "Feature": X.columns,
    "Importance": model.feature_importances_
})

importance_df = importance_df.sort_values(
    by="Importance",
    ascending=False
)

print("\nFEATURE IMPORTANCE")
print(importance_df)

# -----------------------------------
# FEATURE IMPORTANCE GRAPH
# -----------------------------------

plt.figure(figsize=(10, 6))

plt.barh(
    importance_df["Feature"],
    importance_df["Importance"]
)

plt.xlabel("Importance")
plt.ylabel("Feature")

plt.title("Random Forest Feature Importance")

plt.tight_layout()

plt.savefig("data/feature_importance.png")

print("\nFeature importance graph saved!")

# -----------------------------------
# SHAP EXPLAINABILITY
# -----------------------------------

explainer = shap.TreeExplainer(model)

shap_values = explainer.shap_values(X_test)

print("\nGenerating SHAP summary plot...")

shap.summary_plot(
    shap_values[1],
    X_test,
    show=False
)

plt.tight_layout()

plt.savefig("data/shap_summary.png")

print("SHAP summary plot saved!")