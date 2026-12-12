import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ApiRequestError, pembinaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { Modal } from '../../components/pembina/Modal'
import { Pagination } from '../../components/pembina/Pagination'
import { TolakSetoranModal } from '../../components/pembina/TolakSetoranModal'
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

const STATUS_TABS: { value: StatusSetoran | ''; label: string }[] = [
  { value: 'DIAJUKAN', label: 'Menunggu ACC' },
  { value: '', label: 'Semua' },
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

export function VerifikasiSetoranPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialStatusParam = searchParams.get('status')
  const initialGrupParam = searchParams.get('grupId') ?? ''

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusSetoran | ''>(() => {
    if (initialStatusParam === null) return 'DIAJUKAN'
    return isValidStatus(initialStatusParam) ? initialStatusParam : ''
  })
  const [grupFilter, setGrupFilter] = useState(initialGrupParam)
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
  const [feedback, setFeedback] = useState<{
    variant: 'success' | 'error'
    message: string
  } | null>(null)

  // Modal ACC & Tolak & Aksi Selesai
  const [confirmAccItem, setConfirmAccItem] = useState<SetoranItem | null>(null)
  const [tolakTarget, setTolakTarget] = useState<SetoranItem | null>(null)
  const [tolakError, setTolakError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  // Debounce pencarian
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  // Load dropdown grup milik pembina
  useEffect(() => {
    const controller = new AbortController()
    pembinaApi
      .getGrup(controller.signal)
      .then((grups) => setGrupList(grups))
      .catch(() => {
        // Abaikan jika gagal memuat dropdown grup
      })
    return () => controller.abort()
  }, [])

  // Fetch daftar setoran
  useEffect(() => {
    const controller = new AbortController()
    const { sortBy, sortOrder } = parseSort(sortOption)

    pembinaApi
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
          setError('Gagal memuat daftar setoran.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [debouncedSearch, statusFilter, grupFilter, sortOption, page, reloadTick])

  const syncQueryParams = (nextStatus: StatusSetoran | '', nextGrup: string) => {
    const params: Record<string, string> = {}
    if (nextStatus) {
      params.status = nextStatus
    } else {
      params.status = 'ALL'
    }
    if (nextGrup) params.grupId = nextGrup
    setSearchParams(params, { replace: true })
  }

  const handleStatusChange = (nextStatus: StatusSetoran | '') => {
    setIsLoading(true)
    setStatusFilter(nextStatus)
    setPage(1)
    syncQueryParams(nextStatus, grupFilter)
  }

  const handleGrupChange = (nextGrupId: string) => {
    setIsLoading(true)
    setGrupFilter(nextGrupId)
    setPage(1)
    syncQueryParams(statusFilter, nextGrupId)
  }

  const handleSortChange = (nextSort: SortOption) => {
    setIsLoading(true)
    setSortOption(nextSort)
    setPage(1)
  }

  const handleResetFilters = () => {
    setIsLoading(true)
    setSearchInput('')
    setDebouncedSearch('')
    setStatusFilter('')
    setGrupFilter('')
    setSortOption('createdAt_desc')
    setPage(1)
    syncQueryParams('', '')
  }

  const handleConfirmAcc = async (item: SetoranItem) => {
    setBusyId(item.id)
    setFeedback(null)
    try {
      const res = await pembinaApi.accSetoran(item.id)
      setConfirmAccItem(null)
      setFeedback({
        variant: 'success',
        message: `${res.message || 'Setoran disetujui'}: Setoran #${item.id} (+${formatAngka(item.totalPoin)} poin untuk ${item.user?.nama ?? 'warga'} & stok grup bertambah).`,
      })
      setIsLoading(true)
      setReloadTick((t) => t + 1)
    } catch (err) {
      setConfirmAccItem(null)
      setFeedback({
        variant: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal menyetujui setoran.',
      })
      setIsLoading(true)
      setReloadTick((t) => t + 1)
    } finally {
      setBusyId(null)
    }
  }

  const handleSubmitTolak = async (alasan: string) => {
    if (!tolakTarget) return
    setBusyId(tolakTarget.id)
    setTolakError(null)
    setFeedback(null)
    try {
      const res = await pembinaApi.tolakSetoran(tolakTarget.id, alasan)
      const rejectedId = tolakTarget.id
      setTolakTarget(null)
      setFeedback({
        variant: 'success',
        message: `${res.message || 'Setoran ditolak'}: Setoran #${rejectedId} telah ditolak tanpa mengubah stok maupun poin.`,
      })
      setIsLoading(true)
      setReloadTick((t) => t + 1)
    } catch (err) {
      setTolakError(
        err instanceof Error ? err.message : 'Gagal menolak setoran.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleSelesai = async (item: SetoranItem) => {
    setBusyId(item.id)
    setFeedback(null)
    try {
      const res = await pembinaApi.selesaiSetoran(item.id)
      setFeedback({
        variant: 'success',
        message: `${res.message || 'Setoran diselesaikan'}: Setoran #${item.id} sekarang berstatus SELESAI.`,
      })
      setIsLoading(true)
      setReloadTick((t) => t + 1)
    } catch (err) {
      setFeedback({
        variant: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal menyelesaikan setoran.',
      })
      setIsLoading(true)
      setReloadTick((t) => t + 1)
    } finally {
      setBusyId(null)
    }
  }

  const hasActiveFilter = Boolean(
    searchInput.trim() ||
      statusFilter ||
      grupFilter ||
      sortOption !== 'createdAt_desc',
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Cek &amp; Verifikasi Setoran
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Periksa setoran warga di grup Anda, lalu lakukan ACC, Tolak dengan
            alasan, atau tandai Selesai.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsLoading(true)
            setReloadTick((t) => t + 1)
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-teal-300 hover:text-teal-700"
        >
          Muat Ulang Data
        </button>
      </div>

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} />
      )}

      {/* Quick Tabs Status */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value
          return (
            <button
              key={tab.value || 'ALL'}
              type="button"
              onClick={() => handleStatusChange(tab.value)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-700'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Toolbar Pencarian, Filter Grup & Urutkan */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-5">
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
              placeholder="Cari nama warga atau catatan..."
              aria-label="Cari setoran warga"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
            />
          </div>

          <div className="lg:col-span-4">
            <select
              value={grupFilter}
              onChange={(e) => handleGrupChange(e.target.value)}
              aria-label="Filter grup bank sampah"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
            >
              <option value="">Semua Grup Saya</option>
              {grupList.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <select
              value={sortOption}
              onChange={(e) => handleSortChange(e.target.value as SortOption)}
              aria-label="Urutkan setoran"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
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
              className="font-semibold text-teal-700 hover:underline"
            >
              Tampilkan Semua (Reset Filter)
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
            className="text-xs font-semibold text-teal-700 underline underline-offset-2"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Tabel Setoran */}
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
              {statusFilter === 'DIAJUKAN'
                ? 'Tidak ada setoran yang menunggu verifikasi'
                : 'Tidak ada setoran ditemukan'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {statusFilter === 'DIAJUKAN'
                ? 'Semua setoran yang masuk sudah diproses. Kamu bisa melihat status lainnya lewat tab di atas.'
                : 'Coba ubah kata kunci pencarian atau pilih filter status lain.'}
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Lihat Semua Setoran
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Setoran &amp; Waktu</th>
                    <th className="px-5 py-3.5">Warga &amp; Grup</th>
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
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-slate-900">
                            Setoran #{item.id}
                          </p>
                          {item.fotoUrl && (
                            <span
                              title="Memiliki foto bukti"
                              className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700"
                            >
                              Foto
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {formatTanggalWaktu(item.createdAt)}
                        </p>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">
                          {item.user?.nama ?? '-'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.grup?.nama ?? '-'}
                        </p>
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
                      <td className="px-5 py-4 whitespace-nowrap font-bold text-teal-700">
                        +{formatAngka(item.totalPoin)} Poin
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {item.status === 'DIAJUKAN' && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => setConfirmAccItem(item)}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                              >
                                ACC
                              </button>
                              <button
                                type="button"
                                disabled={busyId === item.id}
                                onClick={() => {
                                  setTolakError(null)
                                  setTolakTarget(item)
                                }}
                                className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                              >
                                Tolak
                              </button>
                            </>
                          )}

                          {item.status === 'DISETUJUI' && (
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => void handleSelesai(item)}
                              className="rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
                            >
                              {busyId === item.id ? 'Proses...' : 'Selesai'}
                            </button>
                          )}

                          <Link
                            to={`/pembina/setoran/${item.id}`}
                            className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                          >
                            Detail
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              meta={meta}
              itemLabel="setoran"
              onPageChange={(nextPage) => {
                setIsLoading(true)
                setPage(nextPage)
              }}
            />
          </>
        )}
      </div>

      {/* Modal Konfirmasi ACC */}
      <Modal
        open={Boolean(confirmAccItem)}
        title={
          confirmAccItem
            ? `Setujui (ACC) Setoran #${confirmAccItem.id}?`
            : 'Setujui Setoran'
        }
        subtitle="Proses ini berjalan dalam transaksi atomik di server."
        onClose={() => {
          if (busyId === null) setConfirmAccItem(null)
        }}
        maxWidthClass="max-w-md"
      >
        {confirmAccItem && (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
              <p className="font-bold">Dampak persetujuan (ACC):</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-emerald-900">
                <li>
                  Status setoran berubah menjadi{' '}
                  <span className="font-bold">DISETUJUI</span>.
                </li>
                <li>
                  Poin warga{' '}
                  <span className="font-bold">
                    {confirmAccItem.user?.nama ?? '-'}
                  </span>{' '}
                  bertambah{' '}
                  <span className="font-bold">
                    +{formatAngka(confirmAccItem.totalPoin)} Poin
                  </span>
                  .
                </li>
                <li>
                  Stok grup{' '}
                  <span className="font-bold">
                    {confirmAccItem.grup?.nama ?? '-'}
                  </span>{' '}
                  bertambah untuk {confirmAccItem.detail.length} kategori.
                </li>
              </ul>
            </div>

            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-xs">
              {confirmAccItem.detail.map((d) => (
                <li
                  key={d.id}
                  className="flex items-center justify-between px-3.5 py-2.5"
                >
                  <span className="font-semibold text-slate-800">
                    {d.kategori.nama} ({formatAngka(d.jumlah)}{' '}
                    {d.kategori.satuan})
                  </span>
                  <span className="font-bold text-teal-700">
                    +{formatAngka(d.poin)} Poin
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => setConfirmAccItem(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void handleConfirmAcc(confirmAccItem)}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {busyId === confirmAccItem.id
                  ? 'Memproses ACC...'
                  : 'Ya, Setujui (ACC)'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tolak Setoran */}
      <TolakSetoranModal
        key={tolakTarget?.id ?? 'closed'}
        open={Boolean(tolakTarget)}
        setoranId={tolakTarget?.id ?? null}
        wargaNama={tolakTarget?.user?.nama}
        isSubmitting={busyId !== null}
        errorMessage={tolakError}
        onClose={() => {
          setTolakTarget(null)
          setTolakError(null)
        }}
        onSubmit={handleSubmitTolak}
      />
    </div>
  )
}
