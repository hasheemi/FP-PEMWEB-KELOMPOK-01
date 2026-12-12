import type { PaginatedResponse } from './warga'

export interface MerchandiseItem {
  id: number
  nama: string
  poinDibutuhkan: number
  stok: number
  gambarUrl: string | null
  isActive: boolean
  createdAt: string
}

export interface MerchandisePayload {
  nama: string
  poinDibutuhkan: number
  stok: number
  gambarUrl?: string
  isActive: boolean
}

export type MerchandiseListResponse = PaginatedResponse<MerchandiseItem>

export type StatusPenukaran = 'DIAJUKAN' | 'DIPROSES' | 'SELESAI' | 'DITOLAK'

export interface PenukaranDetail {
  id: number
  merchandiseId: number
  jumlah: number
  poin: number
  merchandise: { id: number; nama: string; gambarUrl: string | null }
}

export interface PenukaranItem {
  id: number
  userId: number
  status: StatusPenukaran
  totalPoin: number
  createdAt: string
  detail: PenukaranDetail[]
}

export interface CreatePenukaranPayload {
  detail: Array<{ merchandiseId: number; jumlah: number }>
}

export type PenukaranListResponse = PaginatedResponse<PenukaranItem>
