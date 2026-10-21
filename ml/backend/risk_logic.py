"""Heuristic drift classification and intervention rules, moved unchanged from main.py.

THESE THRESHOLDS ARE NOT MODEL OUTPUT. Do not change them without team approval.
"""

# total_drift below 50 -> "Stable"; 50 up to (not including) 80 -> "Slow Decline"; 80+ -> "Fast Collapse"
DRIFT_SLOW_DECLINE_MIN = 50
DRIFT_FAST_COLLAPSE_MIN = 80

# dropout_risk >= 0.75 -> immediate contact; >= 0.5 -> tutoring referral
RISK_IMMEDIATE_CONTACT_MIN = 0.75
RISK_TUTORING_MIN = 0.5

DRIFT_CATEGORIES = ("Stable", "Slow Decline", "Fast Collapse")
INTERVENTIONS = ("Immediate Instructor Contact", "Tutoring Referral", "Regular Monitoring")


def compute_total_drift(deadline_miss_rate, click_decay, mean_score):
    """Same formula as before. Works for single numbers and for pandas Series."""
    return deadline_miss_rate + abs(click_decay) + (100 - mean_score)


def get_drift_category(total_drift: float) -> str:
    if total_drift < DRIFT_SLOW_DECLINE_MIN:
        return "Stable"
    elif total_drift < DRIFT_FAST_COLLAPSE_MIN:
        return "Slow Decline"
    else:
        return "Fast Collapse"


def get_intervention(drift_category: str, dropout_risk: float) -> str:
    if drift_category == "Fast Collapse" or dropout_risk >= RISK_IMMEDIATE_CONTACT_MIN:
        return "Immediate Instructor Contact"
    elif drift_category == "Slow Decline" or dropout_risk >= RISK_TUTORING_MIN:
        return "Tutoring Referral"
    else:
        return "Regular Monitoring"