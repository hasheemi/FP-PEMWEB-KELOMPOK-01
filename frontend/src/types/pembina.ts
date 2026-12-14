import type {
  GrafikBulananItem,
  Satuan,
  StatusSetoran,
} from './warga'

export interface DashboardGrupRingkas {
  id: number
  nama: string
  kodeUndangan: string
}

export interface StokPerKategoriItem {
  kategoriId: number
  nama: string
  satuan: Satuan | '-'
  jumlah: number
}

export interface DashboardPembinaData {
  grup: DashboardGrupRingkas[]
  totalAnggota: number
  totalSetoran: number
  perStatus: Record<StatusSetoran, number>
  stokPerKategori: StokPerKategoriItem[]
  grafik: GrafikBulananItem[]
}

export interface CreateKategoriPayload {
  nama: string
  satuan: Satuan
  poinPerSatuan: number
  isActive?: boolean
}

export interface UpdateKategoriPayload {
  nama?: string
  satuan?: Satuan
  poinPerSatuan?: number
  isActive?: boolean
}

export interface KategoriListQuery {
  search?: string
  isActive?: '' | 'true' | 'false'
  page?: number
  limit?: number
}

export interface CreateGrupPayload {
  nama: string
  alamat?: string
}

export interface GrupAnggotaUser {
  id: number
  nama: string
  email: string
  noHp?: string | null
  role: 'WARGA' | 'PEMBINA'
  poin: number
  createdAt: string
}

export interface GrupAnggotaItem {
  id: number
  joinedAt: string
  user: GrupAnggotaUser
}

export interface GrupAnggotaListQuery {
  search?: string
  page?: number
  limit?: number
}

export interface MerchandiseItem {
  id: number
  nama: string
  poinDibutuhkan: number
  stok: number
  gambarUrl?: string | null
  isActive: boolean
  createdAt: string
}

export interface MerchandiseListQuery {
  search?: string
  isActive?: '' | 'true' | 'false'
  page?: number
  limit?: number
}

export interface CreateMerchandisePayload {
  nama: string
  poinDibutuhkan: number
  stok: number
  gambarUrl?: string
  // file gambar (multipart, maks 5MB) -> diunggah ke Neon Object Storage
  gambar?: File | null
  isActive?: boolean
}

export interface UpdateMerchandisePayload {
  nama?: string
  poinDibutuhkan?: number
  stok?: number
  gambarUrl?: string
  gambar?: File | null
  isActive?: boolean
}

export type StatusPenukaran = 'DIAJUKAN' | 'DIPROSES' | 'SELESAI' | 'DITOLAK'

export interface DetailPenukaranItem {
  id: number
  penukaranId: number
  merchandiseId: number
  jumlah: number
  poin: number
  merchandise: {
    id: number
    nama: string
    gambarUrl?: string | null
  }
}

export interface PenukaranItem {
  id: number
  userId: number
  status: StatusPenukaran
  totalPoin: number
  createdAt: string
  user?: {
    id: number
    nama: string
    email: string
  }
  detail: DetailPenukaranItem[]
}

export interface PenukaranListQuery {
  search?: string
  status?: StatusPenukaran | ''
  page?: number
  limit?: number
}
