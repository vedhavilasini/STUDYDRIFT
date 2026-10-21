import pandas as pd

from project_paths import DATA_DIR

from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    roc_auc_score
)


# -----------------------------------
# LOAD DATASET
# -----------------------------------

df = pd.read_csv(
    DATA_DIR / "mabd_final_dataset.csv"
)

print("\nDATASET PREVIEW")
print(df.head())


# -----------------------------------
# FEATURES AND TARGET
# -----------------------------------

X = df.drop(columns=["dropout"])

# Remove non-feature columns if present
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
# TRAIN MODEL
# -----------------------------------

model = LogisticRegression(max_iter=1000)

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

print("\nMODEL RESULTS")
print(f"Accuracy: {accuracy:.4f}")
print(f"AUC-ROC: {auc:.4f}")

print("\nCONFUSION MATRIX")
print(confusion_matrix(y_test, y_pred))

print("\nCLASSIFICATION REPORT")
print(classification_report(y_test, y_pred))