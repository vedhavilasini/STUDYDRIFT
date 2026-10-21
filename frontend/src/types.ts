export type RiskCategory = 'Stable' | 'Slow Decline' | 'Fast Collapse'

export type StudentSort = 'risk_desc' | 'risk_asc' | 'score_asc' | 'student_id'

export interface ApiHealthResponse {
  status: string
  model_loaded: boolean
  model_status?: string
  model_error?: string | null
  dataset_loaded?: boolean
  dataset_error?: string | null
  students_scored?: number
  scoring_error?: string | null
}

/** One student's latest dataset row plus model/heuristic outputs, exactly as the API returns it. */
export interface StudentRecord {
  student_id: number
  /** MODEL output: predicted probability of dropout (0 to 1). */
  dropout_risk: number
  /** HEURISTIC from total_drift, not a model prediction. */
  drift_category: RiskCategory
  /** Rule combining drift_category (heuristic) and dropout_risk (model). */
  intervention: string
  /** HEURISTIC drift score. */
  total_drift: number
  last_week: number
  mean_score: number
  deadline_miss_rate: number
  submission_count: number
  total_clicks: number
  active_days: number
  resource_diversity: number
  click_decay: number
}

/** Kept so older imports keep working. */
export type StudentRisk = StudentRecord

export interface StudentsQuery {
  limit?: number
  offset?: number
  sort?: StudentSort
  drift_category?: RiskCategory
  intervention?: string
  search?: string
  min_risk?: number
  max_risk?: number
}

export interface StudentsPage {
  items: StudentRecord[]
  /** Total students matching the filters (from the X-Total-Count header). */
  total: number
  limit: number | null
  offset: number
}

export interface PredictionRequest {
  student_id: number
  week: number
  mean_score: number
  deadline_miss_rate: number
  submission_count: number
  total_clicks: number
  active_days: number
  resource_diversity: number
  click_decay: number
}

export interface PredictionResponse {
  student_id: number
  dropout_risk: number
  prediction: number
  drift_category: RiskCategory
  intervention: string
  total_drift: number
}

export interface WeeklyTrendPoint {
  week: number
  rows: number
  students: number
  avg_mean_score: number
  avg_deadline_miss_rate: number
  avg_total_clicks: number
  avg_click_decay: number
  avg_total_drift: number
}

export interface SignalCounts {
  risk_ge_0_55: number
  risk_gt_0_70: number
  mean_score_below_65: number
  total_clicks_below_220: number
}

export interface StudentsSummary {
  total: number
  by_drift_category: Record<RiskCategory, number>
  by_intervention: Record<string, number>
  risk_distribution: {
    risk_ge_0_75: number
    risk_0_50_to_0_75: number
    risk_lt_0_50: number
  }
  average_dropout_risk: number
  signal_counts: SignalCounts
}

export interface AnalyticsSummary {
  predictions_available: boolean
  dataset: {
    source_file: string
    rows: number
    unique_students: number
    week_min: number
    week_max: number
    dropout_label_share_of_rows: number | null
  }
  data_quality: {
    duplicate_student_week_rows: number
    students_with_conflicting_labels: number | null
    students_with_multiple_rows_at_latest_week: number
    students_whose_latest_week_rows_differ_in_features: number
    note: string
  }
  weekly_trend: WeeklyTrendPoint[]
  /** null when the model is unavailable. */
  students: StudentsSummary | null
  definitions: Record<string, string>
}

export interface ModelInfo {
  model_available: boolean
  model_error: string | null
  model: {
    model_type: string
    n_estimators: number | null
    n_features: number
    feature_names: string[]
    classes: number[]
    model_file_name: string
    model_file_size_mb: number
    load_warnings: string[]
  } | null
  runtime: {
    python: string
    scikit_learn: string
    numpy: string
    pandas: string
  }
  dataset_label_definition: string
  metrics: {
    saved_model_metrics: { status: string; detail: string }
    unverified_reference_results: {
      source_file: string
      warning: string
      results: { model: string; auc: number }[] | null
    }
  }
  known_limitations: string[]
}