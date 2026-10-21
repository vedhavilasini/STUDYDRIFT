
import pandas as pd
import matplotlib

from project_paths import DATA_DIR, MODEL_DIR
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import joblib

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

if (MODEL_DIR / "random_forest_model.pkl").exists() and os.environ.get("ALLOW_MODEL_OVERWRITE") != "1":
    raise SystemExit(
        "Refusing to run: model/random_forest_model.pkl already exists and would be "
        "overwritten. Set ALLOW_MODEL_OVERWRITE=1 only if the team approved retraining."
    )

df = pd.read_csv(DATA_DIR / "mabd_final_dataset.csv")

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
    X, y,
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

plt.figure(figsize=(10, 6))
plt.barh(importance_df["Feature"], importance_df["Importance"])
plt.xlabel("Importance")
plt.ylabel("Feature")
plt.title("Random Forest Feature Importance")
plt.tight_layout()
plt.savefig(DATA_DIR / "feature_importance.png")
plt.close()

print("\nFeature importance graph saved!")

# -----------------------------------
# SAVE MODEL + FEATURE NAMES (always runs)
# -----------------------------------

MODEL_DIR.mkdir(parents=True, exist_ok=True)

joblib.dump(model, MODEL_DIR / "random_forest_model.pkl")
print("\nModel saved to model/random_forest_model.pkl")

joblib.dump(list(X.columns), MODEL_DIR / "feature_names.pkl")
print("Feature names saved to model/feature_names.pkl")

# -----------------------------------
# SHAP EXPLAINABILITY (optional - skip if it fails)
# -----------------------------------

print("\nAttempting SHAP summary plot...")

try:
    import shap

    X_explain = X_test.sample(n=50, random_state=42)

    explainer = shap.TreeExplainer(model)
    shap_values = explainer.shap_values(X_explain)

    if isinstance(shap_values, list):
        shap_plot_values = shap_values[1]
    else:
        shap_plot_values = shap_values[:, :, 1]

    shap.summary_plot(shap_plot_values, X_explain, show=False)
    plt.tight_layout()
    plt.savefig(DATA_DIR / "shap_summary.png")
    plt.close()

    print("SHAP summary plot saved!")

except Exception as e:
    print(f"SHAP skipped (error: {e})")
    print("Model and features are still saved. SHAP is optional.")