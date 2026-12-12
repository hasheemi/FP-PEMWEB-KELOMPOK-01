import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ApiRequestError, pembinaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { Pagination } from '../../components/pembina/Pagination'
import type { GrupAnggotaItem } from '../../types/pembina'
import type { GrupItem, PaginationMeta } from '../../types/warga'
import { formatAngka, formatTanggal } from '../../utils/format'

export function AnggotaPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialGrupParam = searchParams.get('grupId') ?? ''

  const [grupList, setGrupList] = useState<GrupItem[]>([])
  const [selectedGrupId, setSelectedGrupId] = useState(initialGrupParam)
  const [isLoadingGrup, setIsLoadingGrup] = useState(true)
  const [grupError, setGrupError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [reloadTick, setReloadTick] = useState(0)

  const [rows, setRows] = useState<GrupAnggotaItem[]>([])
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  })
  const [isLoadingRows, setIsLoadingRows] = useState(false)
  const [rowsError, setRowsError] = useState<string | null>(null)
  const [copiedKode, setCopiedKode] = useState(false)

  // Load daftar grup milik Pembina
  useEffect(() => {
    const controller = new AbortController()
    pembinaApi
      .getGrup(controller.signal)
      .then((data) => {
        setGrupList(data)
        setGrupError(null)
        if (data.length > 0) {
          const validParam = data.some(
            (g) => String(g.id) === initialGrupParam,
          )
          const targetId = validParam ? initialGrupParam : String(data[0].id)
          setSelectedGrupId((prev) => prev || targetId)
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setGrupError(
          err instanceof Error ? err.message : 'Gagal memuat daftar grup.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingGrup(false)
        }
      })

    return () => controller.abort()
  }, [initialGrupParam])

  // Debounce pencarian anggota
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  // Fetch anggota grup terpilih
  useEffect(() => {
    if (!selectedGrupId) return
    const controller = new AbortController()

    pembinaApi
      .getGrupAnggota(
        selectedGrupId,
        {
          search: debouncedSearch,
          page,
          limit: 10,
        },
        controller.signal,
      )
      .then((res) => {
        setRows(res.data)
        setMeta(res.meta)
        setRowsError(null)
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        if (err instanceof ApiRequestError) {
          setRowsError(err.message)
        } else if (err instanceof Error) {
          setRowsError(err.message)
        } else {
          setRowsError('Gagal memuat daftar anggota grup.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingRows(false)
        }
      })

    return () => controller.abort()
  }, [selectedGrupId, debouncedSearch, page, reloadTick])

  const activeGrup =
    grupList.find((g) => String(g.id) === selectedGrupId) ?? null

  const handleSelectGrup = (nextId: string) => {
    setIsLoadingRows(true)
    setSelectedGrupId(nextId)
    setPage(1)
    setSearchParams(nextId ? { grupId: nextId } : {}, { replace: true })
  }

  const handleCopyKode = async (kode: string) => {
    try {
      await navigator.clipboard.writeText(kode)
      setCopiedKode(true)
      window.setTimeout(() => setCopiedKode(false), 2000)
    } catch {
      // Abaikan jika clipboard diblokir browser
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Daftar Anggota Grup
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Pantau warga yang tergabung dalam grup bank sampah Anda beserta
            saldo poinnya.
          </p>
        </div>

        <Link
          to="/pembina/grup"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-teal-300 hover:text-teal-700"
        >
          Kelola Grup &amp; Kode
        </Link>
      </div>

      {grupError && <AlertBanner variant="error" message={grupError} />}

      {isLoadingGrup ? (
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-6" />
      ) : grupList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center shadow-xs">
          <p className="text-base font-bold text-slate-800">
            Belum ada grup bank sampah
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Buat grup bank sampah terlebih dahulu agar warga dapat bergabung
            menggunakan kode undangan.
          </p>
          <Link
            to="/pembina/grup"
            className="mt-5 inline-flex rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            + Buat Grup Sekarang
          </Link>
        </div>
      ) : (
        <>
          {/* Kartu Info Grup Terpilih */}
          {activeGrup && (
            <div className="flex flex-col gap-4 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-50/80 to-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wide text-teal-700 uppercase">
                  Grup Terpilih
                </p>
                <h2 className="mt-0.5 text-lg font-extrabold text-slate-900">
                  {activeGrup.nama}
                </h2>
                <p className="text-xs text-slate-500">
                  {activeGrup.alamat || 'Alamat belum diisi'} •{' '}
                  {formatAngka(meta.total)} anggota terdaftar
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-center">
                  <p className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                    Kode Undangan
                  </p>
                  <p className="font-mono text-base font-extrabold tracking-widest text-teal-800">
                    {activeGrup.kodeUndangan}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyKode(activeGrup.kodeUndangan)}
                  className="rounded-xl bg-teal-700 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                >
                  {copiedKode ? 'Tersalin!' : 'Salin Kode'}
                </button>
              </div>
            </div>
          )}

          {/* Toolbar Pilih Grup & Cari Anggota */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <select
                  value={selectedGrupId}
                  onChange={(e) => handleSelectGrup(e.target.value)}
                  aria-label="Pilih grup bank sampah"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
                >
                  {grupList.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nama} ({g._count?.anggota ?? 0} anggota)
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative sm:col-span-7">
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
                    setIsLoadingRows(true)
                    setSearchInput(e.target.value)
                  }}
                  placeholder="Cari nama atau email anggota..."
                  aria-label="Cari anggota grup"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
                />
              </div>
            </div>
          </div>

          {rowsError && (
            <div className="space-y-2">
              <AlertBanner variant="error" message={rowsError} />
              <button
                type="button"
                onClick={() => {
                  setIsLoadingRows(true)
                  setReloadTick((t) => t + 1)
                }}
                className="text-xs font-semibold text-teal-700 underline underline-offset-2"
              >
                Coba lagi
              </button>
            </div>
          )}

          {/* Tabel Anggota */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            {isLoadingRows ? (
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
                  {searchInput.trim()
                    ? 'Anggota tidak ditemukan'
                    : 'Belum ada warga yang bergabung'}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {searchInput.trim()
                    ? 'Coba ubah kata kunci pencarian nama atau email.'
                    : activeGrup
                      ? `Bagikan kode undangan "${activeGrup.kodeUndangan}" kepada warga agar mereka dapat bergabung ke grup ini.`
                      : 'Bagikan kode undangan grup kepada warga.'}
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                      <tr>
                        <th className="px-5 py-3.5">Warga</th>
                        <th className="px-5 py-3.5">Email</th>
                        <th className="px-5 py-3.5">Nomor HP</th>
                        <th className="px-5 py-3.5">Saldo Poin</th>
                        <th className="px-5 py-3.5">Bergabung</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {rows.map((item) => (
                        <tr
                          key={item.id}
                          className="transition hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-800">
                                {item.user.nama.slice(0, 2).toUpperCase()}
                              </div>
                              <span className="font-bold text-slate-900">
                                {item.user.nama}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-slate-600">
                            {item.user.email}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-slate-600">
                            {item.user.noHp || '-'}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap font-bold text-emerald-700">
                            {formatAngka(item.user.poin)} Poin
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-500">
                            {formatTanggal(item.joinedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  meta={meta}
                  itemLabel="anggota"
                  onPageChange={(nextPage) => {
                    setIsLoadingRows(true)
                    setPage(nextPage)
                  }}
                />
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
