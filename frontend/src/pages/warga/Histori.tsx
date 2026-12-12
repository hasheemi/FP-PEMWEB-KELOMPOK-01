import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ApiRequestError, wargaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { StatusBadge } from '../../components/warga/StatusBadge'
import type {
  GrupItem,
  PaginationMeta,
  SetoranItem,
  StatusSetoran,
} from '../../types/warga'
import { formatAngka, formatTanggalWaktu } from '../../utils/format'

type SortOption =
  | 'createdAt_desc'
  | 'createdAt_asc'
  | 'totalPoin_desc'
  | 'totalPoin_asc'
  | 'status_asc'

const STATUS_OPTIONS: { value: StatusSetoran | ''; label: string }[] = [
  { value: '', label: 'Semua Status' },
  { value: 'DIAJUKAN', label: 'Diajukan' },
  { value: 'DISETUJUI', label: 'Disetujui' },
  { value: 'SELESAI', label: 'Selesai' },
  { value: 'DITOLAK', label: 'Ditolak' },
  { value: 'DIBATALKAN', label: 'Dibatalkan' },
]

function isValidStatus(value: string | null): value is StatusSetoran {
  return (
    value === 'DIAJUKAN' ||
    value === 'DISETUJUI' ||
    value === 'SELESAI' ||
    value === 'DITOLAK' ||
    value === 'DIBATALKAN'
  )
}

function parseSort(sort: SortOption): {
  sortBy: 'createdAt' | 'totalPoin' | 'status'
  sortOrder: 'asc' | 'desc'
} {
  switch (sort) {
    case 'createdAt_asc':
      return { sortBy: 'createdAt', sortOrder: 'asc' }
    case 'totalPoin_desc':
      return { sortBy: 'totalPoin', sortOrder: 'desc' }
    case 'totalPoin_asc':
      return { sortBy: 'totalPoin', sortOrder: 'asc' }
    case 'status_asc':
      return { sortBy: 'status', sortOrder: 'asc' }
    default:
      return { sortBy: 'createdAt', sortOrder: 'desc' }
  }
}

export function HistoriSetoranPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialStatus = searchParams.get('status')

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusSetoran | ''>(() =>
    isValidStatus(initialStatus) ? initialStatus : '',
  )
  const [grupFilter, setGrupFilter] = useState('')
  const [sortOption, setSortOption] = useState<SortOption>('createdAt_desc')
  const [page, setPage] = useState(1)
  const [reloadTick, setReloadTick] = useState(0)

  const [grupList, setGrupList] = useState<GrupItem[]>([])
  const [rows, setRows] = useState<SetoranItem[]>([])
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Debounce pencarian
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  // Load daftar grup untuk dropdown filter
  useEffect(() => {
    const controller = new AbortController()
    wargaApi
      .getGrup(controller.signal)
      .then((grups) => setGrupList(grups))
      .catch(() => {
        // Opsional: abaikan jika gagal load filter grup
      })
    return () => controller.abort()
  }, [])

  // Fetch daftar setoran sesuai filter/search/sort/pagination
  useEffect(() => {
    const controller = new AbortController()
    const { sortBy, sortOrder } = parseSort(sortOption)

    wargaApi
      .getSetoranList(
        {
          search: debouncedSearch,
          status: statusFilter,
          grupId: grupFilter,
          sortBy,
          sortOrder,
          page,
          limit: 10,
        },
        controller.signal,
      )
      .then((res) => {
        setRows(res.data)
        setMeta(res.meta)
        setError(null)
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        if (err instanceof ApiRequestError) {
          setError(err.message)
        } else if (err instanceof Error) {
          setError(err.message)
        } else {
          setError('Gagal memuat histori setoran.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [debouncedSearch, statusFilter, grupFilter, sortOption, page, reloadTick])

  const handleStatusChange = (nextStatus: StatusSetoran | '') => {
    setIsLoading(true)
    setStatusFilter(nextStatus)
    setPage(1)
    if (nextStatus) {
      setSearchParams({ status: nextStatus }, { replace: true })
    } else {
      setSearchParams({}, { replace: true })
    }
  }

  const handleGrupChange = (nextGrupId: string) => {
    setIsLoading(true)
    setGrupFilter(nextGrupId)
    setPage(1)
  }

  const handleSortChange = (nextSort: SortOption) => {
    setIsLoading(true)
    setSortOption(nextSort)
    setPage(1)
  }

  const handlePageChange = (nextPage: number) => {
    setIsLoading(true)
    setPage(nextPage)
  }

  const hasActiveFilter = Boolean(
    searchInput.trim() || statusFilter || grupFilter || sortOption !== 'createdAt_desc',
  )

  const handleResetFilters = () => {
    setIsLoading(true)
    setSearchInput('')
    setDebouncedSearch('')
    setStatusFilter('')
    setGrupFilter('')
    setSortOption('createdAt_desc')
    setPage(1)
    setSearchParams({}, { replace: true })
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Histori Setoran
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Cari, filter, dan pantau seluruh riwayat pengajuan setoran sampahmu.
          </p>
        </div>

        <Link
          to="/warga/setor"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          + Setor Sampah Baru
        </Link>
      </div>

      {/* Toolbar Pencarian, Filter & Urutkan */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search */}
          <div className="relative lg:col-span-4">
            <svg
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setIsLoading(true)
                setSearchInput(e.target.value)
              }}
              placeholder="Cari berdasarkan catatan..."
              aria-label="Cari histori setoran"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          {/* Filter Status */}
          <div className="lg:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) =>
                handleStatusChange(e.target.value as StatusSetoran | '')
              }
              aria-label="Filter status setoran"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value || 'ALL'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Grup */}
          <div className="lg:col-span-3">
            <select
              value={grupFilter}
              onChange={(e) => handleGrupChange(e.target.value)}
              aria-label="Filter grup bank sampah"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            >
              <option value="">Semua Grup</option>
              {grupList.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama}
                </option>
              ))}
            </select>
          </div>

          {/* Urutkan */}
          <div className="lg:col-span-2">
            <select
              value={sortOption}
              onChange={(e) => handleSortChange(e.target.value as SortOption)}
              aria-label="Urutkan setoran"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            >
              <option value="createdAt_desc">Terbaru</option>
              <option value="createdAt_asc">Terlama</option>
              <option value="totalPoin_desc">Poin Tertinggi</option>
              <option value="totalPoin_asc">Poin Terendah</option>
              <option value="status_asc">Status (A-Z)</option>
            </select>
          </div>
        </div>

        {hasActiveFilter && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
            <span className="text-slate-500">
              Menampilkan {formatAngka(meta.total)} setoran sesuai filter.
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Reset Filter
            </button>
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="space-y-2">
          <AlertBanner variant="error" message={error} />
          <button
            type="button"
            onClick={() => {
              setIsLoading(true)
              setReloadTick((t) => t + 1)
            }}
            className="text-xs font-semibold text-emerald-700 underline underline-offset-2"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Tabel / Konten */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        {isLoading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-14 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-bold text-slate-800">
              {hasActiveFilter
                ? 'Tidak ada setoran yang cocok'
                : 'Belum ada histori setoran'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {hasActiveFilter
                ? 'Coba ubah kata kunci pencarian atau reset filter yang dipilih.'
                : 'Mulai ajukan setoran sampah pertamamu untuk mendapatkan poin.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              {hasActiveFilter ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Reset Filter
                </button>
              ) : (
                <Link
                  to="/warga/setor"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Setor Sampah Sekarang
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Setoran &amp; Tanggal</th>
                    <th className="px-5 py-3.5">Grup</th>
                    <th className="px-5 py-3.5">Rincian Sampah</th>
                    <th className="px-5 py-3.5">Total Poin</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {rows.map((item) => (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="font-bold text-slate-900">
                          Setoran #{item.id}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatTanggalWaktu(item.createdAt)}
                        </p>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap text-slate-700">
                        {item.grup?.nama ?? '-'}
                      </td>
                      <td className="max-w-xs px-5 py-4">
                        <p className="truncate text-slate-700">
                          {item.detail
                            .map(
                              (d) =>
                                `${d.kategori.nama} (${formatAngka(d.jumlah)} ${d.kategori.satuan})`,
                            )
                            .join(', ')}
                        </p>
                        {item.catatan && (
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            “{item.catatan}”
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap font-bold text-emerald-700">
                        +{formatAngka(item.totalPoin)} Poin
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <Link
                          to={`/warga/setoran/${item.id}`}
                          className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          Lihat Detail
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 text-xs sm:flex-row">
              <p className="text-slate-500">
                Halaman{' '}
                <span className="font-bold text-slate-800">{meta.page}</span>{' '}
                dari{' '}
                <span className="font-bold text-slate-800">
                  {meta.totalPages}
                </span>{' '}
                • Total{' '}
                <span className="font-bold text-slate-800">
                  {formatAngka(meta.total)}
                </span>{' '}
                setoran
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => handlePageChange(meta.page - 1)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  ← Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={meta.page >= meta.totalPages}
                  onClick={() => handlePageChange(meta.page + 1)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Berikutnya →
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
