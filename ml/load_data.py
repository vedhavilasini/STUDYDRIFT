
import pandas as pd

from project_paths import DATA_DIR

# Load datasets
student_vle = pd.read_csv(DATA_DIR / "studentVle.csv")
student_info = pd.read_csv(DATA_DIR / "studentInfo.csv")
student_assessment = pd.read_csv(DATA_DIR / "studentAssessment.csv")
assessments = pd.read_csv(DATA_DIR / "assessments.csv")
student_registration = pd.read_csv(DATA_DIR / "studentRegistration.csv")

# Print first rows
print("\nSTUDENT VLE")
print(student_vle.head())

print("\nSTUDENT INFO")
print(student_info.head())

# Print columns
print("\nSTUDENT VLE COLUMNS")
print(student_vle.columns)

print("\nSTUDENT INFO COLUMNS")
print(student_info.columns)

# Dataset shapes
print("\nDATASET SHAPES")
print("studentVle:", student_vle.shape)
print("studentInfo:", student_info.shape)
print("studentAssessment:", student_assessment.shape)
print("assessments:", assessments.shape)
print("studentRegistration:", student_registration.shape)
