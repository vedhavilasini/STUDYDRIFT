export type RiskCategory = 'Stable' | 'Slow Decline' | 'Fast Collapse'

export interface ApiHealthResponse {
  status: string
  model_loaded: boolean
}

export interface StudentRisk {
  student_id: number
  dropout_risk: number
  drift_category: RiskCategory
  intervention: string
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
}

export interface StudentRecord extends StudentRisk {
  name: string
  cohort: string
  mean_score: number
  deadline_miss_rate: number
  submission_count: number
  total_clicks: number
  active_days: number
  resource_diversity: number
  click_decay: number
  last_week: number
}
