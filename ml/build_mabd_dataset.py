
import pandas as pd

from project_paths import DATA_DIR

# -----------------------------------
# LOAD DATASETS
# -----------------------------------

academic = pd.read_csv(DATA_DIR / "academic_features.csv")
interaction = pd.read_csv(DATA_DIR / "interaction_features.csv")
student_info = pd.read_csv(DATA_DIR / "studentInfo.csv")

# -----------------------------------
# MERGE ACADEMIC + INTERACTION
# -----------------------------------

mabd = pd.merge(
    academic,
    interaction,
    on=["id_student", "week"],
    how="inner"
)

print("\nMERGED DRIFT FEATURES")
print(mabd.head())

# -----------------------------------
# CREATE DROPOUT LABEL
# -----------------------------------

# Keep only needed columns
student_info = student_info[
    ["id_student", "final_result"]
].copy()

# Create binary target
student_info["dropout"] = (
    student_info["final_result"]
    .isin(["Withdrawn", "Fail"])
    .astype(int)
)

# Merge target into dataset
mabd = pd.merge(
    mabd,
    student_info[["id_student", "dropout"]],
    on="id_student",
    how="left"
)

# -----------------------------------
# HANDLE MISSING VALUES
# -----------------------------------

mabd = mabd.fillna(0)

# -----------------------------------
# DISPLAY FINAL DATASET
# -----------------------------------

print("\nFINAL MABD DATASET")
print(mabd.head())

print("\nDataset Shape:")
print(mabd.shape)

# -----------------------------------
# SAVE FINAL DATASET
# -----------------------------------

mabd.to_csv(
    DATA_DIR / "mabd_final_dataset.csv",
    index=False
)

print("\nmabd_final_dataset.csv saved successfully!")
