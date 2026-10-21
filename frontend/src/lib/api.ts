import type {
  AnalyticsSummary,
  ApiHealthResponse,
  ModelInfo,
  PredictionRequest,
  PredictionResponse,
  StudentRecord,
  StudentsPage,
  StudentsQuery,
} from '../types'

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ??
  'http://localhost:8000'

async function readJson<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') ?? ''

  if (contentType.includes('application/json')) {
    return (await response.json()) as T
  }

  const text = await response.text()
  if (!text) {
    throw new Error(`Request failed with status ${response.status}`)
  }

  return JSON.parse(text) as T
}

async function request(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers)

  // Only declare a JSON body when there is one. A Content-Type header on plain
  // GET requests makes browsers send an extra CORS "preflight" request first.
  if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new Error(`Could not reach the StudyDrift API at ${API_BASE_URL}. Check that the backend is running.`)
  }

  if (!response.ok) {
    const errorBody = await readJson<{ detail?: unknown }>(response).catch(
      () => ({ detail: undefined } as { detail?: unknown }),
    )
    throw new Error(
      typeof errorBody.detail === 'string'
        ? errorBody.detail
        : `Request failed with status ${response.status}`,
    )
  }

  return response
}

async function fetchJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await request(path, options)
  return readJson<T>(response)
}

export async function getHealth(signal?: AbortSignal): Promise<ApiHealthResponse> {
  return fetchJson<ApiHealthResponse>('/health', { signal })
}

/** One page of students plus the total number matching the filters. */
export async function getStudentsPage(
  query: StudentsQuery = {},
  signal?: AbortSignal,
): Promise<StudentsPage> {
  const params = new URLSearchParams()
  if (query.limit !== undefined) params.set('limit', String(query.limit))
  if (query.offset) params.set('offset', String(query.offset))
  if (query.sort) params.set('sort', query.sort)
  if (query.drift_category) params.set('drift_category', query.drift_category)
  if (query.intervention) params.set('intervention', query.intervention)
  if (query.search) params.set('search', query.search)
  if (query.min_risk !== undefined) params.set('min_risk', String(query.min_risk))
  if (query.max_risk !== undefined) params.set('max_risk', String(query.max_risk))

  const queryString = params.toString()
  const response = await request(`/students${queryString ? `?${queryString}` : ''}`, { signal })
  const items = await readJson<StudentRecord[]>(response)

  const totalHeader = response.headers.get('X-Total-Count')
  const total =
    totalHeader !== null && Number.isFinite(Number(totalHeader)) ? Number(totalHeader) : items.length

  return { items, total, limit: query.limit ?? null, offset: query.offset ?? 0 }
}

export async function getStudent(studentId: number, signal?: AbortSignal): Promise<StudentRecord> {
  return fetchJson<StudentRecord>(`/students/${studentId}`, { signal })
}

export async function getAnalyticsSummary(signal?: AbortSignal): Promise<AnalyticsSummary> {
  return fetchJson<AnalyticsSummary>('/analytics/summary', { signal })
}

export async function getModelInfo(signal?: AbortSignal): Promise<ModelInfo> {
  return fetchJson<ModelInfo>('/model-info', { signal })
}

export async function predictStudent(
  payload: PredictionRequest,
): Promise<PredictionResponse> {
  return fetchJson<PredictionResponse>('/predict', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export { API_BASE_URL }