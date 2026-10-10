import type {
  ApiHealthResponse,
  PredictionRequest,
  PredictionResponse,
  StudentRisk,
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

async function fetchJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  })

  if (!response.ok) {
    const errorBody = await readJson<{ detail?: string }>(response).catch(
      () => ({ detail: undefined } as { detail?: string }),
    )
    throw new Error(errorBody.detail ?? `Request failed with status ${response.status}`)
  }

  return readJson<T>(response)
}

export async function getHealth(): Promise<ApiHealthResponse> {
  return fetchJson<ApiHealthResponse>('/health')
}

export async function getStudents(): Promise<StudentRisk[]> {
  return fetchJson<StudentRisk[]>('/students')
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
