import joblib
import os

MODEL_PATH = "../model/random_forest_model.pkl"
FEATURES_PATH = "../model/feature_names.pkl"

if not os.path.exists(MODEL_PATH):
    raise FileNotFoundError(
        f"Model not found at {MODEL_PATH}. "
        "Ask Vedha to run train_random_forest.py first."
    )

model = joblib.load(MODEL_PATH)
feature_names = joblib.load(FEATURES_PATH)

print(f"Model loaded successfully.")
print(f"Expected features: {feature_names}")