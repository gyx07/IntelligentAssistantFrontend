import type { TokenResponse } from '../types/api'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'
const STORAGE_KEY = 'intelligent-assistant-auth'

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly retryAfter?: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface StoredAuth extends TokenResponse {}

function readAuth(): StoredAuth | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value ? (JSON.parse(value) as StoredAuth) : null
  } catch {
    localStorage.removeItem(STORAGE_KEY)
    return null
  }
}

export const tokenStore = {
  get: readAuth,
  set(tokens: StoredAuth) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tokens))
    window.dispatchEvent(new Event('auth:changed'))
  },
  clear() {
    localStorage.removeItem(STORAGE_KEY)
    window.dispatchEvent(new Event('auth:changed'))
  },
}

let refreshRequest: Promise<TokenResponse> | null = null

async function parseError(response: Response): Promise<ApiError> {
  let message = `请求失败 (${response.status})`
  try {
    const body = (await response.json()) as {
      detail?: string | Array<{ msg?: string }>
    }
    if (typeof body.detail === 'string') {
      message = body.detail
    } else if (Array.isArray(body.detail)) {
      message = body.detail.map((item) => item.msg).filter(Boolean).join('；')
    }
  } catch {
    // 非 JSON 错误响应保留统一提示。
  }
  const retryAfterValue = Number(response.headers.get('Retry-After'))
  const retryAfter = Number.isFinite(retryAfterValue) && retryAfterValue > 0
    ? retryAfterValue
    : undefined
  return new ApiError(message, response.status, retryAfter)
}

async function refreshTokens(): Promise<TokenResponse> {
  const auth = readAuth()
  if (!auth?.refresh_token) {
    tokenStore.clear()
    throw new ApiError('登录已过期，请重新登录', 401)
  }

  if (!refreshRequest) {
    refreshRequest = fetch(`${API_BASE_URL}/user/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: auth.refresh_token }),
    })
      .then(async (response) => {
        if (!response.ok) throw await parseError(response)
        const tokens = (await response.json()) as TokenResponse
        tokenStore.set(tokens)
        return tokens
      })
      .catch((error) => {
        tokenStore.clear()
        throw error
      })
      .finally(() => {
        refreshRequest = null
      })
  }
  return refreshRequest
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
  retryOnUnauthorized = true,
): Promise<Response> {
  const auth = readAuth()
  const headers = new Headers(init.headers)
  if (!(init.body instanceof FormData) && init.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  if (auth?.access_token) {
    headers.set('Authorization', `Bearer ${auth.access_token}`)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  })
  if (response.status === 401 && retryOnUnauthorized && auth?.refresh_token) {
    await refreshTokens()
    return apiFetch(path, init, false)
  }
  if (!response.ok) throw await parseError(response)
  return response
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await apiFetch(path, init)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export const api = {
  get: <T>(path: string) => apiRequest<T>(path),
  post: <T>(path: string, body?: unknown) =>
    apiRequest<T>(path, {
      method: 'POST',
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  patch: <T>(path: string, body: unknown) =>
    apiRequest<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
  upload: <T>(path: string, formData: FormData) =>
    apiRequest<T>(path, { method: 'POST', body: formData }),
}

export { API_BASE_URL }
