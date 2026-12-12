export type Role = 'WARGA' | 'PEMBINA'

export interface UserGrupSummary {
  id: number
  nama: string
  alamat?: string | null
  kodeUndangan: string
}

export interface AuthUser {
  id: number
  nama: string
  email: string
  noHp?: string | null
  role: Role
  poin: number
  createdAt?: string
  grup?: UserGrupSummary[]
  grupDibuat?: UserGrupSummary[]
}

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterPayload {
  nama: string
  email: string
  password: string
  noHp: string
  role: Role
  namaBank?: string
  alamat?: string
}

export interface AuthResponse {
  token?: string
  user?: AuthUser
  message?: string
}

export function getDashboardPathByRole(role: Role): string {
  return role === 'PEMBINA' ? '/pembina/dashboard' : '/warga/dashboard'
}
