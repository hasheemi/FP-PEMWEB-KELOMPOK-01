import type {
  AuthResponse,
  AuthUser,
  LoginPayload,
  RegisterPayload,
} from '../types/auth'
import type {
  DashboardWargaData,
  GrupItem,
  KategoriItem,
  PaginatedResponse,
  SetoranItem,
  SetoranListQuery,
} from '../types/warga'
import type {
  CreatePenukaranPayload,
  MerchandiseItem,
  MerchandiseListResponse,
  MerchandisePayload,
  PenukaranItem,
} from '../types/merchandise'

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) || '/api'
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
  // Mendukung format error backend Hasheemi ({ details: [{ path, message }] }) maupun { errors }
  const rawErrors = data.details ?? data.errors
  if (!rawErrors) return undefined

  if (Array.isArray(rawErrors)) {
    const mapped: Record<string, string> = {}
    for (const item of rawErrors) {
      if (item && typeof item === 'object') {
        const entry = item as Record<string, unknown>
        const path = Array.isArray(entry.path)
          ? String(entry.path[0] ?? '')
          : String(entry.path ?? entry.field ?? '')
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
    for (const [key, value] of Object.entries(
      rawErrors as Record<string, unknown>,
    )) {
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
      'Tidak dapat terhubung ke server backend. Pastikan server Express berjalan di port 3005.',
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
    const body = (
      data && typeof data === 'object' ? data : {}
    ) as Record<string, unknown>
    const fieldErrors = extractFieldErrors(body)
    const firstDetailMsg = fieldErrors ? Object.values(fieldErrors)[0] : null
    const baseMessage =
      (typeof body.message === 'string' && body.message) ||
      (typeof body.error === 'string' && body.error) ||
      (response.status === 404
        ? 'Endpoint API tidak ditemukan (404).'
        : `Terjadi kesalahan pada server (${response.status}).`)

    const message =
      baseMessage === 'Validasi gagal' && firstDetailMsg
        ? `${baseMessage}: ${firstDetailMsg}`
        : baseMessage

    throw new ApiRequestError(message, response.status, fieldErrors)
  }

  return data as T
}

function unwrapData<T>(payload: T | { data: T }): T {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data: T }).data
  }
  return payload as T
}

export const authApi = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const raw = await apiFetch<AuthResponse | { data: AuthResponse }>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    )
    return unwrapData(raw)
  },

  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const raw = await apiFetch<
      AuthResponse | { data: AuthUser | AuthResponse; message?: string }
    >('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    if (raw && typeof raw === 'object' && 'data' in raw && raw.data) {
      const inner = raw.data
      if (typeof inner === 'object' && 'token' in inner) {
        return inner as AuthResponse
      }
      return {
        user: inner as AuthUser,
        message: 'message' in raw ? raw.message : undefined,
      }
    }
    return raw as AuthResponse
  },

  async me(signal?: AbortSignal): Promise<AuthUser> {
    const raw = await apiFetch<
      AuthUser | { data: AuthUser } | { user: AuthUser }
    >('/auth/me', {
      method: 'GET',
      signal,
    })
    const unwrapped = unwrapData(raw)
    if (
      unwrapped &&
      typeof unwrapped === 'object' &&
      'user' in unwrapped &&
      unwrapped.user
    ) {
      return unwrapped.user
    }
    return unwrapped as AuthUser
  },
}

export const wargaApi = {
  async getDashboard(signal?: AbortSignal): Promise<DashboardWargaData> {
    const raw = await apiFetch<{ data: DashboardWargaData }>(
      '/dashboard/warga',
      { method: 'GET', signal },
    )
    return unwrapData(raw)
  },

  async getGrup(signal?: AbortSignal): Promise<GrupItem[]> {
    const raw = await apiFetch<{ data: GrupItem[] }>('/grup', {
      method: 'GET',
      signal,
    })
    return unwrapData(raw)
  },

  async joinGrup(kodeUndangan: string): Promise<GrupItem> {
    const raw = await apiFetch<{ data: GrupItem }>('/grup/join', {
      method: 'POST',
      body: JSON.stringify({ kodeUndangan: kodeUndangan.trim().toUpperCase() }),
    })
    return unwrapData(raw)
  },

  async getActiveKategori(signal?: AbortSignal): Promise<KategoriItem[]> {
    const raw = await apiFetch<PaginatedResponse<KategoriItem>>(
      '/kategori?isActive=true&limit=100',
      { method: 'GET', signal },
    )
    return Array.isArray(raw.data) ? raw.data : []
  },

  getSetoranList(
    query: SetoranListQuery,
    signal?: AbortSignal,
  ): Promise<PaginatedResponse<SetoranItem>> {
    const params = new URLSearchParams()
    if (query.search?.trim()) params.set('search', query.search.trim())
    if (query.status) params.set('status', query.status)
    if (query.grupId) params.set('grupId', query.grupId)
    if (query.sortBy) params.set('sortBy', query.sortBy)
    if (query.sortOrder) params.set('sortOrder', query.sortOrder)
    params.set('page', String(query.page ?? 1))
    params.set('limit', String(query.limit ?? 10))

    return apiFetch<PaginatedResponse<SetoranItem>>(
      `/setoran?${params.toString()}`,
      { method: 'GET', signal },
    )
  },

  async getSetoranDetail(
    id: number | string,
    signal?: AbortSignal,
  ): Promise<SetoranItem> {
    const raw = await apiFetch<{ data: SetoranItem }>(`/setoran/${id}`, {
      method: 'GET',
      signal,
    })
    return unwrapData(raw)
  },

  async createSetoran(formData: FormData): Promise<SetoranItem> {
    const raw = await apiFetch<{ data: SetoranItem }>('/setoran', {
      method: 'POST',
      body: formData,
    })
    return unwrapData(raw)
  },

  async batalSetoran(
    id: number | string,
  ): Promise<{ setoranId: number; message?: string }> {
    const raw = await apiFetch<{
      data: { setoranId: number }
      message?: string
    }>(`/setoran/${id}/batal`, {
      method: 'PATCH',
    })
    return {
      setoranId: raw.data?.setoranId ?? Number(id),
      message: raw.message,
    }
  },
}

export const merchandiseApi = {
  list(params: { search?: string; isActive?: boolean; page?: number; limit?: number } = {}, signal?: AbortSignal): Promise<MerchandiseListResponse> {
    const query = new URLSearchParams()
    if (params.search?.trim()) query.set('search', params.search.trim())
    if (params.isActive !== undefined) query.set('isActive', String(params.isActive))
    query.set('page', String(params.page ?? 1))
    query.set('limit', String(params.limit ?? 8))
    return apiFetch<MerchandiseListResponse>(`/merchandise?${query.toString()}`, { signal })
  },

  async create(payload: MerchandisePayload): Promise<MerchandiseItem> {
    const response = await apiFetch<{ data: MerchandiseItem }>('/merchandise', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return unwrapData(response)
  },

  async update(id: number, payload: Partial<MerchandisePayload>): Promise<MerchandiseItem> {
    const response = await apiFetch<{ data: MerchandiseItem }>(`/merchandise/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return unwrapData(response)
  },

  async deactivate(id: number): Promise<MerchandiseItem> {
    const response = await apiFetch<{ data: MerchandiseItem }>(`/merchandise/${id}`, { method: 'DELETE' })
    return unwrapData(response)
  },
}

export const penukaranApi = {
  async create(payload: CreatePenukaranPayload): Promise<PenukaranItem> {
    const response = await apiFetch<{ data: PenukaranItem }>('/penukaran', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return unwrapData(response)
  },
}
