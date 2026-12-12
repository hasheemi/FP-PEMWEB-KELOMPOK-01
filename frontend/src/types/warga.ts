export type StatusSetoran =
  | 'DIAJUKAN'
  | 'DISETUJUI'
  | 'DITOLAK'
  | 'DIBATALKAN'
  | 'SELESAI'

export type Satuan = 'KG' | 'PCS'

export interface GrupItem {
  id: number
  nama: string
  alamat?: string | null
  kodeUndangan: string
  pembinaId: number
  createdAt: string
  _count?: {
    anggota: number
  }
}

export interface KategoriItem {
  id: number
  nama: string
  satuan: Satuan
  poinPerSatuan: number
  isActive: boolean
  pembinaId: number
  createdAt: string
}

export interface DetailSetoranItem {
  id: number
  setoranId: number
  kategoriId: number
  jumlah: number
  poin: number
  kategori: {
    id?: number
    nama: string
    satuan: Satuan
  }
}

export interface SetoranItem {
  id: number
  userId: number
  grupId: number
  status: StatusSetoran
  totalPoin: number
  fotoUrl?: string | null
  catatan?: string | null
  alasanTolak?: string | null
  createdAt: string
  verifiedAt?: string | null
  user?: {
    id: number
    nama: string
    email: string
  }
  grup?: {
    id: number
    nama: string
    pembinaId?: number
  }
  detail: DetailSetoranItem[]
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: PaginationMeta
}

export interface GrafikBulananItem {
  bulan: string
  jumlahSetoran: number
  totalPoin: number
}

export interface DashboardWargaData {
  poin: number
  totalKg: number
  perStatus: Record<StatusSetoran, number>
  grafik6Bulan: GrafikBulananItem[]
  historiTerbaru: SetoranItem[]
}

export interface SetoranListQuery {
  search?: string
  status?: StatusSetoran | ''
  grupId?: string
  sortBy?: 'createdAt' | 'totalPoin' | 'status'
  sortOrder?: 'asc' | 'desc'
  page?: number
  limit?: number
}
