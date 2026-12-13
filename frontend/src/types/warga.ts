export type StatusSetoran =
  | 'DIAJUKAN'
  | 'DISETUJUI'
  | 'DITOLAK'
  | 'DIBATALKAN'
  | 'SELESAI'

export type Satuan = 'KG' | 'PCS'

export type StatusPenukaran = 'DIAJUKAN' | 'DIPROSES' | 'SELESAI' | 'DITOLAK'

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

export interface PenukaranRingkasItem {
  id: number
  userId: number
  status: StatusPenukaran
  totalPoin: number
  createdAt: string
  detail: {
    id: number
    merchandiseId: number
    jumlah: number
    poin: number
    merchandise: { id: number; nama: string; gambarUrl?: string | null }
  }[]
}

export interface DashboardWargaData {
  poin: number
  poinMasuk: number
  poinDipakai: number
  totalKg: number
  totalSampah: number
  totalSetoranDisetujui: number
  totalPenukaran: number
  penukaranAktif: { jumlah: number; totalPoin: number }
  perStatus: Record<StatusSetoran, number>
  perStatusPenukaran: Record<StatusPenukaran, number>
  grafik6Bulan: GrafikBulananItem[]
  historiTerbaru: SetoranItem[]
  penukaranTerbaru: PenukaranRingkasItem[]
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
