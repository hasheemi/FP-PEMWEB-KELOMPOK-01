import type {
  AuthResponse,
  AuthUser,
  LoginPayload,
  RegisterPayload,
} from '../types/auth'

const API_BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) || '/api'
const TOKEN_STORAGE_KEY = 'token'

export class ApiRequestError extends Error {
  status: number
  fieldErrors?: Record<string, string>

  constructor(
    message: string,
    status: number,
    fieldErrors?: Record<string, string>,
  ) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function setStoredToken(token: string): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, token)
}

export function clearStoredToken(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY)
}

function extractFieldErrors(
  data: Record<string, unknown>,
): Record<string, string> | undefined {
  // Mendukung format error Zod / Express umum: { errors: { email: '...' } } atau { errors: [{ path: ['email'], message: '...' }] }
  const rawErrors = data.errors
  if (!rawErrors) return undefined

  if (Array.isArray(rawErrors)) {
    const mapped: Record<string, string> = {}
    for (const item of rawErrors) {
      if (item && typeof item === 'object') {
        const entry = item as Record<string, unknown>
        const path = Array.isArray(entry.path)
          ? String(entry.path[0] ?? '')
          : String(entry.field ?? entry.path ?? '')
        const msg = typeof entry.message === 'string' ? entry.message : ''
        if (path && msg) {
          mapped[path] = msg
        }
      }
    }
    return Object.keys(mapped).length > 0 ? mapped : undefined
  }

  if (typeof rawErrors === 'object') {
    const mapped: Record<string, string> = {}
    for (const [key, value] of Object.entries(rawErrors as Record<string, unknown>)) {
      if (typeof value === 'string') {
        mapped[key] = value
      } else if (Array.isArray(value) && typeof value[0] === 'string') {
        mapped[key] = value[0]
      }
    }
    return Object.keys(mapped).length > 0 ? mapped : undefined
  }

  return undefined
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken()
  const headers = new Headers(options.headers)

  const isFormData = options.body instanceof FormData
  if (!isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error
    }
    throw new ApiRequestError(
      'Tidak dapat terhubung ke server backend. Pastikan server Express sudah berjalan.',
      0,
    )
  }

  let data: unknown
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null)
  } else {
    const text = await response.text().catch(() => '')
    data = text ? { message: text } : null
  }

  if (!response.ok) {
    const body = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
    const message =
      (typeof body.message === 'string' && body.message) ||
      (typeof body.error === 'string' && body.error) ||
      (response.status === 404
        ? 'Endpoint API belum tersedia di backend (404).'
        : `Terjadi kesalahan pada server (${response.status}).`)

    throw new ApiRequestError(message, response.status, extractFieldErrors(body))
  }

  return data as T
}

export const authApi = {
  login(payload: LoginPayload): Promise<AuthResponse> {
    return apiFetch<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  register(payload: RegisterPayload): Promise<AuthResponse> {
    return apiFetch<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async me(signal?: AbortSignal): Promise<AuthUser> {
    const res = await apiFetch<AuthUser | { user: AuthUser }>('/auth/me', {
      method: 'GET',
      signal,
    })
    if (res && typeof res === 'object' && 'user' in res && res.user) {
      return res.user
    }
    return res as AuthUser
  },
}
