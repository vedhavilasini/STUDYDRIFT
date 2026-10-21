# StudyDrift: ML pipeline (`ml/`)

Predicts student dropout risk from weekly academic and VLE-activity signals
(MABD framework) on the OULAD dataset. The FastAPI backend in `backend/` serves
the saved Random Forest model.

## Folder layout

| Path | Purpose |
|---|---|
| `project_paths.py` | Shared folder locations so scripts work from any directory |
| `requirements.txt` | Full environment (pipeline + API) |
| `backend/` | FastAPI API (see `backend/README.md`) |
| `data/` | Raw OULAD CSVs, generated feature files, plots (git-ignored) |
| `model/` | `random_forest_model.pkl`, `feature_names.pkl` (git-ignored) |

## Scripts

| Script | Reads (in `data/`) | Writes |
|---|---|---|
| `load_data.py` | raw CSVs | nothing (prints) |
| `academic_features.py` | `studentAssessment.csv`, `assessments.csv` | `academic_features.csv` |
| `interaction_features.py` | `studentVle.csv`, `vle.csv` | `interaction_features.csv` |
| `weekly_features.py` | `studentVle.csv` | `weekly_features.csv`, `weekly_clicks.csv` (not used by other scripts) |
| `build_mabd_dataset.py` | `academic_features.csv`, `interaction_features.csv`, `studentInfo.csv` | `mabd_final_dataset.csv` |
| `train_logistic_regression.py` | `mabd_final_dataset.csv` | nothing (prints) |
| `train_random_forest.py` | `mabd_final_dataset.csv` | `model/*.pkl`, `feature_importance.png`, `shap_summary.png` |
| `generate_final_visuals.py` | `mabd_final_dataset.csv` | plots + `final_results_table.csv` (trains its own models in memory; saves none) |
| `temporal_drift_analysis.py` | `mabd_final_dataset.csv` | `temporal_drift_features.csv` |
| `quadrant_and_intervention_analysis.py` | `temporal_drift_features.csv` | `quadrant_analysis.csv`, `intervention_tags.csv` |
| `social_and_relative_drift.py` | `studentVle.csv`, `vle.csv` | `social_drift_features.csv`, `enhanced_interaction_features.csv` |

## Pipeline order

1. `academic_features.py`
2. `interaction_features.py`
3. `build_mabd_dataset.py`
4. `train_random_forest.py` (retrains and overwrites the saved model)
5. `generate_final_visuals.py`

Research analysis (separate): `temporal_drift_analysis.py`, then
`quadrant_and_intervention_analysis.py`; `social_and_relative_drift.py` is independent.

## Existing artifacts: do not regenerate without team approval

* `data/mabd_final_dataset.csv` and `model/random_forest_model.pkl` (about 467 MB, scikit-learn 1.4.2).
* `data/final_results_table.csv` comes from `generate_final_visuals.py`, which trains its own models
  in memory. It is not verified to describe the saved model, and no metrics for the saved model are stored.
* The training scripts split rows randomly, so rows of the same student can land in both train and test.

## Model input features (in order)

`week, mean_score, deadline_miss_rate, submission_count, total_clicks, active_days,
resource_diversity, click_decay`

## Environment

Python 3.11. scikit-learn is pinned to the version recorded in the saved model (1.4.2),
which also needs NumPy below 2.

```powershell
cd ml
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Do not use the old `ml/venv` (scikit-learn 1.8.0).

## Caveats

* A pickled scikit-learn model may not load under a different scikit-learn version.
* Only load pickle files you created yourself; unpickling runs code.
* Not yet verified: that the pins install together and that the saved model loads under them.