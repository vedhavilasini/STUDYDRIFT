"""Loads the dataset once, scores each student's latest row once, serves cached results."""

import logging
from typing import Any, Optional

import numpy as np
import pandas as pd

from app_config import DATASET_PATH, FEATURE_NAMES
from risk_logic import (
    DRIFT_CATEGORIES,
    INTERVENTIONS,
    RISK_IMMEDIATE_CONTACT_MIN,
    RISK_TUTORING_MIN,
    compute_total_drift,
    get_drift_category,
    get_intervention,
)

logger = logging.getLogger("studydrift.students")

DEFINITIONS = {
    "dropout_risk": (
        "Model probability (predict_proba) that the student's latest dataset row belongs to the "
        "dropout class. About 80% of dataset rows were probably in the model's training split, "
        "so this is not an out-of-sample estimate."
    ),
    "total_drift": "Heuristic: deadline_miss_rate + abs(click_decay) + (100 - mean_score). Not a model output.",
    "drift_category": (
        "Heuristic from total_drift alone: below 50 Stable, 50 to below 80 Slow Decline, "
        "80 and above Fast Collapse. Not a model prediction."
    ),
    "intervention": "Rule combining drift_category (heuristic) and dropout_risk (model).",
    "latest_week": (
        "Each student's highest 'week' value in the dataset. If several rows share it, the last one "
        "in file order is used."
    ),
    "weekly_trend": "Per-week averages of dataset values. These are dataset statistics, not model outputs.",
    "risk_distribution": "Counts of students by dropout_risk, using the thresholds 0.75 and 0.50 from the intervention rule.",
    "signal_counts": (
        "Counts used by the dashboard cards, over each student's latest row. The thresholds "
        "(risk >= 0.55, risk > 0.70, mean_score < 65, total_clicks < 220) are dashboard display "
        "thresholds, not model or drift rules."
    ),
}

# Dashboard display thresholds (the same values the frontend used before).
DASHBOARD_ELEVATED_RISK = 0.55
DASHBOARD_FOLLOW_UP_RISK = 0.70
DASHBOARD_LOW_SCORE = 65
DASHBOARD_LOW_CLICKS = 220


class StudentStore:
    def __init__(self) -> None:
        self.dataset_loaded = False
        self.dataset_error: Optional[str] = None
        self.scored = False
        self.scoring_error: Optional[str] = None
        self._latest: Optional[pd.DataFrame] = None
        self._dataset_summary: dict = {}
        self._data_quality: dict = {}
        self._weekly_trend: list = []
        self._reset_scores()

    def _reset_scores(self) -> None:
        self._records: list = []
        self._by_id: dict = {}
        self._ids = np.array([], dtype=np.int64)
        self._id_strs = np.array([], dtype=str)
        self._risk = np.array([], dtype=float)
        self._scores = np.array([], dtype=float)
        self._cats = np.array([], dtype=object)
        self._ints = np.array([], dtype=object)
        self._orders: dict = {}
        self._students_summary: Optional[dict] = None

    @property
    def student_count(self) -> int:
        return len(self._records)

    # ------------------------------------------------------------------ dataset
    def load_dataset(self) -> None:
        self.dataset_loaded = False
        self.dataset_error = None
        self.scored = False
        self.scoring_error = None
        self._latest = None
        self._reset_scores()
        try:
            if not DATASET_PATH.is_file():
                self.dataset_error = "dataset_file_not_found"
                logger.error("Dataset file not found: %s", DATASET_PATH)
                return
            df = pd.read_csv(DATASET_PATH)
            required = ["id_student", *FEATURE_NAMES]
            missing = [c for c in required if c not in df.columns]
            if missing:
                self.dataset_error = "dataset_missing_columns"
                logger.error("Dataset is missing columns: %s", missing)
                return
            if df[required].isna().any().any():
                self.dataset_error = "dataset_has_missing_values"
                logger.error("Dataset has missing values in required columns")
                return
            self._build_dataset_views(df.reset_index(drop=True))
            self.dataset_loaded = True
            logger.info("Dataset loaded: %s rows", len(df))
        except Exception:
            logger.exception("Failed to load dataset")
            self.dataset_error = "dataset_load_failed"
            self.dataset_loaded = False

    def _build_dataset_views(self, df: pd.DataFrame) -> None:
        has_label = "dropout" in df.columns

        # Latest row per student: highest week; ties broken by LAST row in file order.
        self._latest = (
            df.assign(_row=np.arange(len(df)))
            .sort_values(["id_student", "week", "_row"])
            .groupby("id_student", sort=False)
            .tail(1)
            .drop(columns="_row")
            .reset_index(drop=True)
        )

        # Data-quality counts (reported, never "fixed").
        max_week = df.groupby("id_student")["week"].transform("max")
        at_latest = df[df["week"] == max_week]
        rows_per_student = at_latest.groupby("id_student").size()
        distinct_per_student = (
            at_latest.drop_duplicates(subset=["id_student", *FEATURE_NAMES]).groupby("id_student").size()
        )
        self._data_quality = {
            "duplicate_student_week_rows": int(df.duplicated(["id_student", "week"]).sum()),
            "students_with_conflicting_labels": (
                int((df.groupby("id_student")["dropout"].nunique() > 1).sum()) if has_label else None
            ),
            "students_with_multiple_rows_at_latest_week": int((rows_per_student > 1).sum()),
            "students_whose_latest_week_rows_differ_in_features": int((distinct_per_student > 1).sum()),
            "note": (
                "The dataset is used as-is. Duplicate rows and conflicting labels have NOT been "
                "corrected; correcting them requires team approval."
            ),
        }

        self._dataset_summary = {
            "source_file": DATASET_PATH.name,
            "rows": int(len(df)),
            "unique_students": int(df["id_student"].nunique()),
            "week_min": int(df["week"].min()),
            "week_max": int(df["week"].max()),
            "dropout_label_share_of_rows": round(float(df["dropout"].mean()), 4) if has_label else None,
        }

        # Per-week dataset averages (no model involved).
        trend_df = df.assign(
            _drift=compute_total_drift(df["deadline_miss_rate"], df["click_decay"], df["mean_score"])
        )
        grouped = trend_df.groupby("week").agg(
            rows=("id_student", "size"),
            students=("id_student", "nunique"),
            avg_mean_score=("mean_score", "mean"),
            avg_deadline_miss_rate=("deadline_miss_rate", "mean"),
            avg_total_clicks=("total_clicks", "mean"),
            avg_click_decay=("click_decay", "mean"),
            avg_total_drift=("_drift", "mean"),
        )
        self._weekly_trend = [
            {
                "week": int(week),
                "rows": int(row.rows),
                "students": int(row.students),
                "avg_mean_score": round(float(row.avg_mean_score), 2),
                "avg_deadline_miss_rate": round(float(row.avg_deadline_miss_rate), 4),
                "avg_total_clicks": round(float(row.avg_total_clicks), 2),
                "avg_click_decay": round(float(row.avg_click_decay), 2),
                "avg_total_drift": round(float(row.avg_total_drift), 2),
            }
            for week, row in grouped.iterrows()
        ]

    # ------------------------------------------------------------------ scoring
    def score_students(self, model: Any, feature_names: list[str]) -> None:
        """Predict once for every student's latest row. Never raises."""
        self.scored = False
        self.scoring_error = None
        self._reset_scores()
        if not self.dataset_loaded or self._latest is None:
            self.scoring_error = "dataset_unavailable"
            return
        try:
            latest = self._latest
            raw = model.predict_proba(latest[list(feature_names)])[:, 1].astype(float)
            total_drift = compute_total_drift(
                latest["deadline_miss_rate"], latest["click_decay"], latest["mean_score"]
            )

            cats = [get_drift_category(float(t)) for t in total_drift]
            ints = [get_intervention(c, float(p)) for c, p in zip(cats, raw)]
            risk = np.round(raw, 4)

            ids = latest["id_student"].tolist()
            weeks = latest["week"].tolist()
            scores = latest["mean_score"].tolist()
            miss = latest["deadline_miss_rate"].tolist()
            subs = latest["submission_count"].tolist()
            clicks = latest["total_clicks"].tolist()
            days = latest["active_days"].tolist()
            diversity = latest["resource_diversity"].tolist()
            decay = latest["click_decay"].tolist()
            drift_list = total_drift.tolist()

            records = []
            for i in range(len(ids)):
                records.append(
                    {
                        "student_id": int(ids[i]),
                        "dropout_risk": float(risk[i]),
                        "drift_category": cats[i],
                        "intervention": ints[i],
                        "total_drift": round(float(drift_list[i]), 4),
                        "last_week": int(weeks[i]),
                        "mean_score": float(scores[i]),
                        "deadline_miss_rate": float(miss[i]),
                        "submission_count": int(subs[i]),
                        "total_clicks": int(clicks[i]),
                        "active_days": int(days[i]),
                        "resource_diversity": int(diversity[i]),
                        "click_decay": float(decay[i]),
                    }
                )

            scores_arr = np.array(scores, dtype=float)
            clicks_arr = np.array(clicks, dtype=np.int64)

            self._records = records
            self._by_id = {r["student_id"]: r for r in records}
            self._ids = np.array(ids, dtype=np.int64)
            self._id_strs = np.array([str(i) for i in ids])
            self._risk = risk
            self._scores = scores_arr
            self._cats = np.array(cats, dtype=object)
            self._ints = np.array(ints, dtype=object)
            self._orders = {
                # Same order as the old API: risk high to low, ties by student id.
                "risk_desc": np.lexsort((self._ids, -self._risk)),
                "risk_asc": np.lexsort((self._ids, self._risk)),
                "score_asc": np.lexsort((self._ids, self._scores)),
                "student_id": np.argsort(self._ids, kind="stable"),
            }
            self._students_summary = {
                "total": len(records),
                "by_drift_category": {c: int((self._cats == c).sum()) for c in DRIFT_CATEGORIES},
                "by_intervention": {i: int((self._ints == i).sum()) for i in INTERVENTIONS},
                "risk_distribution": {
                    "risk_ge_0_75": int((raw >= RISK_IMMEDIATE_CONTACT_MIN).sum()),
                    "risk_0_50_to_0_75": int(
                        ((raw >= RISK_TUTORING_MIN) & (raw < RISK_IMMEDIATE_CONTACT_MIN)).sum()
                    ),
                    "risk_lt_0_50": int((raw < RISK_TUTORING_MIN).sum()),
                },
                "average_dropout_risk": round(float(raw.mean()), 4),
                "signal_counts": {
                    "risk_ge_0_55": int((risk >= DASHBOARD_ELEVATED_RISK).sum()),
                    "risk_gt_0_70": int((risk > DASHBOARD_FOLLOW_UP_RISK).sum()),
                    "mean_score_below_65": int((scores_arr < DASHBOARD_LOW_SCORE).sum()),
                    "total_clicks_below_220": int((clicks_arr < DASHBOARD_LOW_CLICKS).sum()),
                },
            }
            self.scored = True
            logger.info("Scored %s students", len(records))
        except Exception:
            logger.exception("Scoring students failed")
            self._reset_scores()
            self.scoring_error = "scoring_failed"
            self.scored = False

    # ------------------------------------------------------------------ queries
    def query(
        self,
        *,
        min_risk: Optional[float],
        max_risk: Optional[float],
        drift_category: Optional[str],
        intervention: Optional[str],
        search: Optional[str] = None,
        sort: str,
        limit: Optional[int],
        offset: int,
    ) -> tuple[int, list[dict]]:
        mask = np.ones(len(self._records), dtype=bool)
        if min_risk is not None:
            mask &= self._risk >= min_risk
        if max_risk is not None:
            mask &= self._risk <= max_risk
        if drift_category is not None:
            mask &= self._cats == drift_category
        if intervention is not None:
            mask &= self._ints == intervention
        if search is not None:
            term = search.strip()
            if term:
                # Partial match on the student id, e.g. "3681" finds 368106.
                mask &= np.char.find(self._id_strs, term) >= 0
        order = self._orders[sort]
        selected = order[mask[order]]
        end = None if limit is None else offset + limit
        page = selected[offset:end]
        return int(selected.size), [self._records[int(i)] for i in page]

    def get_student(self, student_id: int) -> Optional[dict]:
        return self._by_id.get(student_id)

    def summary(self) -> dict:
        return {
            "predictions_available": self.scored,
            "dataset": self._dataset_summary,
            "data_quality": self._data_quality,
            "weekly_trend": self._weekly_trend,
            "students": self._students_summary if self.scored else None,
            "definitions": DEFINITIONS,
        }


store = StudentStore()