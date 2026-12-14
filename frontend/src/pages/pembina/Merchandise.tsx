import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiRequestError, pembinaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { Modal } from '../../components/pembina/Modal'
import { Pagination } from '../../components/pembina/Pagination'
import type {
  MerchandiseItem,
  PenukaranItem,
  StatusPenukaran,
} from '../../types/pembina'
import type { PaginationMeta } from '../../types/warga'
import { formatAngka, formatTanggal, formatTanggalWaktu } from '../../utils/format'

interface MerchFormState {
  nama: string
  poinDibutuhkan: string
  stok: string
  gambarUrl: string
  isActive: boolean
}

const EMPTY_FORM: MerchFormState = {
  nama: '',
  poinDibutuhkan: '',
  stok: '0',
  gambarUrl: '',
  isActive: true,
}

const PENUKARAN_BADGE: Record<
  StatusPenukaran,
  { label: string; className: string; dotClass: string }
> = {
  DIAJUKAN: {
    label: 'Diajukan',
    className: 'bg-amber-50 text-amber-800 ring-amber-200',
    dotClass: 'bg-amber-500',
  },
  DIPROSES: {
    label: 'Diproses',
    className: 'bg-sky-50 text-sky-800 ring-sky-200',
    dotClass: 'bg-sky-500',
  },
  SELESAI: {
    label: 'Selesai',
    className: 'bg-teal-50 text-teal-800 ring-teal-200',
    dotClass: 'bg-teal-600',
  },
  DITOLAK: {
    label: 'Ditolak',
    className: 'bg-rose-50 text-rose-800 ring-rose-200',
    dotClass: 'bg-rose-500',
  },
}

function PenukaranStatusBadge({ status }: { status: StatusPenukaran }) {
  const cfg = PENUKARAN_BADGE[status] ?? PENUKARAN_BADGE.DIAJUKAN
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${cfg.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
      {cfg.label}
    </span>
  )
}

export function MerchandisePage() {
  const [activeTab, setActiveTab] = useState<'katalog' | 'penukaran'>('katalog')
  const [feedback, setFeedback] = useState<{
    variant: 'success' | 'error'
    message: string
  } | null>(null)

  // === STATE KATALOG MERCHANDISE ===
  const [merchSearchInput, setMerchSearchInput] = useState('')
  const [merchDebouncedSearch, setMerchDebouncedSearch] = useState('')
  const [merchActiveFilter, setMerchActiveFilter] = useState<
    '' | 'true' | 'false'
  >('')
  const [merchPage, setMerchPage] = useState(1)
  const [merchReloadTick, setMerchReloadTick] = useState(0)
  const [merchRows, setMerchRows] = useState<MerchandiseItem[]>([])
  const [merchMeta, setMerchMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  })
  const [merchLoading, setMerchLoading] = useState(true)
  const [merchError, setMerchError] = useState<string | null>(null)

  // Modal Tambah/Edit Merchandise
  const [modalOpen, setModalOpen] = useState(false)
  const [editingMerch, setEditingMerch] = useState<MerchandiseItem | null>(null)
  const [form, setForm] = useState<MerchFormState>(EMPTY_FORM)
  const [gambarFile, setGambarFile] = useState<File | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [confirmDeactivate, setConfirmDeactivate] =
    useState<MerchandiseItem | null>(null)
  const [busyMerchId, setBusyMerchId] = useState<number | null>(null)

  // === STATE PENUKARAN POIN ===
  const [penukaranSearchInput, setPenukaranSearchInput] = useState('')
  const [penukaranDebouncedSearch, setPenukaranDebouncedSearch] = useState('')
  const [penukaranStatus, setPenukaranStatus] = useState<StatusPenukaran | ''>(
    '',
  )
  const [penukaranPage, setPenukaranPage] = useState(1)
  const [penukaranReloadTick, setPenukaranReloadTick] = useState(0)
  const [penukaranRows, setPenukaranRows] = useState<PenukaranItem[]>([])
  const [penukaranMeta, setPenukaranMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  })
  const [penukaranLoading, setPenukaranLoading] = useState(true)
  const [penukaranError, setPenukaranError] = useState<string | null>(null)
  const [busyPenukaranId, setBusyPenukaranId] = useState<number | null>(null)
  const [confirmTolakPenukaran, setConfirmTolakPenukaran] =
    useState<PenukaranItem | null>(null)

  // Debounce search merchandise
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setMerchDebouncedSearch(merchSearchInput)
      setMerchPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [merchSearchInput])

  // Debounce search penukaran
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPenukaranDebouncedSearch(penukaranSearchInput)
      setPenukaranPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [penukaranSearchInput])

  // Fetch daftar merchandise
  useEffect(() => {
    if (activeTab !== 'katalog') return
    const controller = new AbortController()
    pembinaApi
      .getMerchandiseList(
        {
          search: merchDebouncedSearch,
          isActive: merchActiveFilter,
          page: merchPage,
          limit: 10,
        },
        controller.signal,
      )
      .then((res) => {
        setMerchRows(res.data)
        setMerchMeta(res.meta)
        setMerchError(null)
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setMerchError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat daftar merchandise.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setMerchLoading(false)
        }
      })

    return () => controller.abort()
  }, [
    activeTab,
    merchDebouncedSearch,
    merchActiveFilter,
    merchPage,
    merchReloadTick,
  ])

  // Fetch daftar penukaran poin
  useEffect(() => {
    if (activeTab !== 'penukaran') return
    const controller = new AbortController()
    pembinaApi
      .getPenukaranList(
        {
          search: penukaranDebouncedSearch,
          status: penukaranStatus,
          page: penukaranPage,
          limit: 10,
        },
        controller.signal,
      )
      .then((res) => {
        setPenukaranRows(res.data)
        setPenukaranMeta(res.meta)
        setPenukaranError(null)
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setPenukaranError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat daftar penukaran poin.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setPenukaranLoading(false)
        }
      })

    return () => controller.abort()
  }, [
    activeTab,
    penukaranDebouncedSearch,
    penukaranStatus,
    penukaranPage,
    penukaranReloadTick,
  ])

  const openCreateModal = () => {
    setEditingMerch(null)
    setForm(EMPTY_FORM)
    setGambarFile(null)
    setFieldErrors({})
    setFormError(null)
    setModalOpen(true)
  }

  const openEditModal = (item: MerchandiseItem) => {
    setEditingMerch(item)
    setForm({
      nama: item.nama,
      poinDibutuhkan: String(item.poinDibutuhkan),
      stok: String(item.stok),
      gambarUrl: item.gambarUrl ?? '',
      isActive: item.isActive,
    })
    setGambarFile(null)
    setFieldErrors({})
    setFormError(null)
    setModalOpen(true)
  }

  const handleSubmitMerch = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    const trimmedNama = form.nama.trim()
    const poinNum = Number(form.poinDibutuhkan)
    const stokNum = Number(form.stok)

    if (trimmedNama.length < 2) {
      nextErrors.nama = 'Nama merchandise minimal 2 karakter.'
    }
    if (!Number.isInteger(poinNum) || poinNum <= 0) {
      nextErrors.poinDibutuhkan = 'Poin dibutuhkan harus bilangan bulat > 0.'
    }
    if (!Number.isInteger(stokNum) || stokNum < 0) {
      nextErrors.stok = 'Stok harus bilangan bulat >= 0.'
    }
    if (gambarFile && gambarFile.size > 5 * 1024 * 1024) {
      nextErrors.gambar = 'Ukuran gambar maksimal 5MB.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    setFormError(null)
    setIsSaving(true)
    try {
      if (editingMerch) {
        await pembinaApi.updateMerchandise(editingMerch.id, {
          nama: trimmedNama,
          poinDibutuhkan: poinNum,
          stok: stokNum,
          gambarUrl: form.gambarUrl.trim() || undefined,
          gambar: gambarFile,
          isActive: form.isActive,
        })
        setFeedback({
          variant: 'success',
          message: `Merchandise "${trimmedNama}" berhasil diperbarui.`,
        })
      } else {
        await pembinaApi.createMerchandise({
          nama: trimmedNama,
          poinDibutuhkan: poinNum,
          stok: stokNum,
          gambarUrl: form.gambarUrl.trim() || undefined,
          gambar: gambarFile,
          isActive: true,
        })
        setFeedback({
          variant: 'success',
          message: `Merchandise "${trimmedNama}" berhasil ditambahkan.`,
        })
      }
      setModalOpen(false)
      setEditingMerch(null)
      setMerchLoading(true)
      setMerchReloadTick((t) => t + 1)
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFormError(err.message)
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
      } else if (err instanceof Error) {
        setFormError(err.message)
      } else {
        setFormError('Gagal menyimpan merchandise.')
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeactivateMerch = async (item: MerchandiseItem) => {
    setBusyMerchId(item.id)
    setFeedback(null)
    try {
      const res = await pembinaApi.deleteMerchandise(item.id)
      setConfirmDeactivate(null)
      setFeedback({
        variant: 'success',
        message: res.message || `Merchandise "${item.nama}" dinonaktifkan.`,
      })
      setMerchLoading(true)
      setMerchReloadTick((t) => t + 1)
    } catch (err) {
      setConfirmDeactivate(null)
      setFeedback({
        variant: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menonaktifkan merchandise.',
      })
    } finally {
      setBusyMerchId(null)
    }
  }

  const handleActivateMerch = async (item: MerchandiseItem) => {
    setBusyMerchId(item.id)
    setFeedback(null)
    try {
      await pembinaApi.updateMerchandise(item.id, { isActive: true })
      setFeedback({
        variant: 'success',
        message: `Merchandise "${item.nama}" diaktifkan kembali.`,
      })
      setMerchLoading(true)
      setMerchReloadTick((t) => t + 1)
    } catch (err) {
      setFeedback({
        variant: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal mengaktifkan kembali merchandise.',
      })
    } finally {
      setBusyMerchId(null)
    }
  }

  const handlePenukaranAction = async (
    item: PenukaranItem,
    action: 'proses' | 'selesai' | 'tolak',
  ) => {
    setBusyPenukaranId(item.id)
    setFeedback(null)
    try {
      const res =
        action === 'proses'
          ? await pembinaApi.prosesPenukaran(item.id)
          : action === 'selesai'
            ? await pembinaApi.selesaiPenukaran(item.id)
            : await pembinaApi.tolakPenukaran(item.id)
      setConfirmTolakPenukaran(null)
      setFeedback({
        variant: 'success',
        message:
          res.message || `Penukaran #${item.id} berhasil diperbarui.`,
      })
      setPenukaranLoading(true)
      setPenukaranReloadTick((t) => t + 1)
    } catch (err) {
      setConfirmTolakPenukaran(null)
      setFeedback({
        variant: 'error',
        message:
          err instanceof Error ? err.message : 'Gagal memproses penukaran.',
      })
      setPenukaranLoading(true)
      setPenukaranReloadTick((t) => t + 1)
    } finally {
      setBusyPenukaranId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Merchandise &amp; Penukaran Poin
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Kelola katalog hadiah daur ulang dan proses pengajuan penukaran poin
            warga.
          </p>
        </div>

        {activeTab === 'katalog' && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800"
          >
            + Tambah Merchandise
          </button>
        )}
      </div>

      {/* Switcher Tab */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs">
        <button
          type="button"
          onClick={() => {
            setMerchLoading(true)
            setActiveTab('katalog')
          }}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'katalog'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Katalog Merchandise
        </button>
        <button
          type="button"
          onClick={() => {
            setPenukaranLoading(true)
            setActiveTab('penukaran')
          }}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'penukaran'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Pengajuan Penukaran Poin
        </button>
      </div>

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} />
      )}

      {activeTab === 'katalog' ? (
        <>
          {/* Toolbar Merchandise */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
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
                  value={merchSearchInput}
                  onChange={(e) => {
                    setMerchLoading(true)
                    setMerchSearchInput(e.target.value)
                  }}
                  placeholder="Cari nama merchandise..."
                  aria-label="Cari merchandise"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
                />
              </div>

              <div className="sm:col-span-5">
                <select
                  value={merchActiveFilter}
                  onChange={(e) => {
                    setMerchLoading(true)
                    setMerchActiveFilter(
                      e.target.value as '' | 'true' | 'false',
                    )
                    setMerchPage(1)
                  }}
                  aria-label="Filter status merchandise"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
                >
                  <option value="">Semua Status</option>
                  <option value="true">Aktif</option>
                  <option value="false">Nonaktif</option>
                </select>
              </div>
            </div>
          </div>

          {merchError && <AlertBanner variant="error" message={merchError} />}

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            {merchLoading ? (
              <div className="space-y-3 p-6">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-14 animate-pulse rounded-xl bg-slate-100"
                  />
                ))}
              </div>
            ) : merchRows.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="text-base font-bold text-slate-800">
                  Belum ada merchandise
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Tambahkan hadiah daur ulang agar warga dapat menukarkan poin
                  mereka.
                </p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  + Tambah Merchandise Pertama
                </button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                      <tr>
                        <th className="px-5 py-3.5">Merchandise</th>
                        <th className="px-5 py-3.5">Harga Poin</th>
                        <th className="px-5 py-3.5">Stok</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5">Dibuat</th>
                        <th className="px-5 py-3.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {merchRows.map((item) => (
                        <tr
                          key={item.id}
                          className="transition hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              {item.gambarUrl ? (
                                <img
                                  src={item.gambarUrl}
                                  alt={item.nama}
                                  className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
                                />
                              ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-xs font-bold text-teal-700">
                                  {item.nama.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <span className="font-bold text-slate-900">
                                {item.nama}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap font-bold text-teal-700">
                            {formatAngka(item.poinDibutuhkan)} Poin
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <span
                              className={`font-bold ${
                                item.stok === 0
                                  ? 'text-rose-600'
                                  : 'text-slate-800'
                              }`}
                            >
                              {formatAngka(item.stok)} unit
                            </span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            {item.isActive ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200 ring-inset">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                Aktif
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 ring-inset">
                                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                Nonaktif
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-500">
                            {formatTanggal(item.createdAt)}
                          </td>
                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={busyMerchId === item.id}
                                onClick={() => openEditModal(item)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                              >
                                Edit
                              </button>
                              {item.isActive ? (
                                <button
                                  type="button"
                                  disabled={busyMerchId === item.id}
                                  onClick={() => setConfirmDeactivate(item)}
                                  className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                                >
                                  Nonaktifkan
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyMerchId === item.id}
                                  onClick={() => void handleActivateMerch(item)}
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                >
                                  Aktifkan
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  meta={merchMeta}
                  itemLabel="merchandise"
                  onPageChange={(nextPage) => {
                    setMerchLoading(true)
                    setMerchPage(nextPage)
                  }}
                />
              </>
            )}
          </div>
        </>
      ) : (
        <>
          {/* Toolbar Penukaran Poin */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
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
                  value={penukaranSearchInput}
                  onChange={(e) => {
                    setPenukaranLoading(true)
                    setPenukaranSearchInput(e.target.value)
                  }}
                  placeholder="Cari nama warga pemohon..."
                  aria-label="Cari pengajuan penukaran"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
                />
              </div>

              <div className="sm:col-span-5">
                <select
                  value={penukaranStatus}
                  onChange={(e) => {
                    setPenukaranLoading(true)
                    setPenukaranStatus(e.target.value as StatusPenukaran | '')
                    setPenukaranPage(1)
                  }}
                  aria-label="Filter status penukaran"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
                >
                  <option value="">Semua Status</option>
                  <option value="DIAJUKAN">Diajukan</option>
                  <option value="DIPROSES">Diproses</option>
                  <option value="SELESAI">Selesai</option>
                  <option value="DITOLAK">Ditolak</option>
                </select>
              </div>
            </div>
          </div>

          {penukaranError && (
            <AlertBanner variant="error" message={penukaranError} />
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            {penukaranLoading ? (
              <div className="space-y-3 p-6">
                {[1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="h-14 animate-pulse rounded-xl bg-slate-100"
                  />
                ))}
              </div>
            ) : penukaranRows.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="text-base font-bold text-slate-800">
                  Belum ada pengajuan penukaran poin
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Pengajuan penukaran merchandise dari warga akan muncul di sini.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                      <tr>
                        <th className="px-5 py-3.5">Penukaran &amp; Waktu</th>
                        <th className="px-5 py-3.5">Warga</th>
                        <th className="px-5 py-3.5">Item Merchandise</th>
                        <th className="px-5 py-3.5">Total Poin</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {penukaranRows.map((item) => (
                        <tr
                          key={item.id}
                          className="transition hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-4 whitespace-nowrap">
                            <p className="font-bold text-slate-900">
                              Penukaran #{item.id}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatTanggalWaktu(item.createdAt)}
                            </p>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <p className="font-semibold text-slate-900">
                              {item.user?.nama ?? '-'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {item.user?.email ?? ''}
                            </p>
                          </td>
                          <td className="max-w-xs px-5 py-4">
                            <p className="truncate text-slate-700">
                              {item.detail
                                .map(
                                  (d) =>
                                    `${d.merchandise.nama} (${formatAngka(d.jumlah)}x)`,
                                )
                                .join(', ')}
                            </p>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap font-bold text-teal-700">
                            {formatAngka(item.totalPoin)} Poin
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <PenukaranStatusBadge status={item.status} />
                          </td>
                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {item.status === 'DIAJUKAN' && (
                                <button
                                  type="button"
                                  disabled={busyPenukaranId === item.id}
                                  onClick={() =>
                                    void handlePenukaranAction(item, 'proses')
                                  }
                                  className="rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                                >
                                  Proses
                                </button>
                              )}
                              {item.status === 'DIPROSES' && (
                                <button
                                  type="button"
                                  disabled={busyPenukaranId === item.id}
                                  onClick={() =>
                                    void handlePenukaranAction(item, 'selesai')
                                  }
                                  className="rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                                >
                                  Selesai
                                </button>
                              )}
                              {(item.status === 'DIAJUKAN' ||
                                item.status === 'DIPROSES') && (
                                <button
                                  type="button"
                                  disabled={busyPenukaranId === item.id}
                                  onClick={() => setConfirmTolakPenukaran(item)}
                                  className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                                >
                                  Tolak
                                </button>
                              )}
                              {(item.status === 'SELESAI' ||
                                item.status === 'DITOLAK') && (
                                <span className="text-xs text-slate-400">
                                  Final
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  meta={penukaranMeta}
                  itemLabel="penukaran"
                  onPageChange={(nextPage) => {
                    setPenukaranLoading(true)
                    setPenukaranPage(nextPage)
                  }}
                />
              </>
            )}
          </div>
        </>
      )}

      {/* Modal Tambah / Edit Merchandise */}
      <Modal
        open={modalOpen}
        title={
          editingMerch
            ? `Edit Merchandise: ${editingMerch.nama}`
            : 'Tambah Merchandise Baru'
        }
        onClose={() => {
          if (!isSaving) setModalOpen(false)
        }}
      >
        <form onSubmit={handleSubmitMerch} className="space-y-4">
          {formError && <AlertBanner variant="error" message={formError} />}

          <div className="space-y-1.5">
            <label
              htmlFor="merch-nama"
              className="block text-sm font-semibold text-slate-700"
            >
              Nama Merchandise <span className="text-rose-500">*</span>
            </label>
            <input
              id="merch-nama"
              type="text"
              value={form.nama}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, nama: e.target.value }))
              }
              placeholder="Contoh: Tote Bag Daur Ulang"
              disabled={isSaving}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
            />
            {fieldErrors.nama && (
              <p className="text-xs font-medium text-rose-600">
                {fieldErrors.nama}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="merch-poin"
                className="block text-sm font-semibold text-slate-700"
              >
                Poin Dibutuhkan <span className="text-rose-500">*</span>
              </label>
              <input
                id="merch-poin"
                type="number"
                min={1}
                step={1}
                value={form.poinDibutuhkan}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    poinDibutuhkan: e.target.value,
                  }))
                }
                placeholder="Contoh: 500"
                disabled={isSaving}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
              />
              {fieldErrors.poinDibutuhkan && (
                <p className="text-xs font-medium text-rose-600">
                  {fieldErrors.poinDibutuhkan}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="merch-stok"
                className="block text-sm font-semibold text-slate-700"
              >
                Stok Tersedia <span className="text-rose-500">*</span>
              </label>
              <input
                id="merch-stok"
                type="number"
                min={0}
                step={1}
                value={form.stok}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, stok: e.target.value }))
                }
                placeholder="Contoh: 10"
                disabled={isSaving}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
              />
              {fieldErrors.stok && (
                <p className="text-xs font-medium text-rose-600">
                  {fieldErrors.stok}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="merch-gambar-file"
              className="block text-sm font-semibold text-slate-700"
            >
              Gambar Merchandise (Opsional, maks 5MB)
            </label>
            <input
              id="merch-gambar-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={isSaving}
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null
                setGambarFile(file)
                setFieldErrors((prev) => ({ ...prev, gambar: '' }))
              }}
              className="w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-teal-800"
            />
            {(gambarFile || form.gambarUrl) && (
              <div className="mt-2 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <img
                  src={gambarFile ? URL.createObjectURL(gambarFile) : form.gambarUrl}
                  alt="Pratinjau gambar merchandise"
                  className="h-14 w-14 rounded-lg object-cover"
                />
                <div className="min-w-0 text-xs text-slate-600">
                  <p className="truncate font-semibold text-slate-800">
                    {gambarFile ? gambarFile.name : 'Gambar saat ini'}
                  </p>
                  <p>
                    {gambarFile
                      ? (gambarFile.size / 1024).toFixed(0) + ' KB'
                      : 'Kosongkan file untuk mempertahankan gambar lama'}
                  </p>
                </div>
              </div>
            )}
            {fieldErrors.gambar && (
              <p className="text-xs font-medium text-rose-600">{fieldErrors.gambar}</p>
            )}
            <input
              id="merch-gambar"
              type="text"
              value={form.gambarUrl}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, gambarUrl: e.target.value }))
              }
              placeholder="atau tempel URL gambar (opsional)"
              disabled={isSaving}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-600 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
            />
          </div>

          {editingMerch && (
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
              <span className="text-sm font-semibold text-slate-800">
                Merchandise Aktif
              </span>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, isActive: e.target.checked }))
                }
                disabled={isSaving}
                className="h-4.5 w-4.5 rounded border-slate-300 text-teal-700 focus:ring-teal-500"
              />
            </label>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={isSaving}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Merchandise'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Nonaktifkan Merchandise */}
      <Modal
        open={Boolean(confirmDeactivate)}
        title="Nonaktifkan Merchandise?"
        onClose={() => {
          if (busyMerchId === null) setConfirmDeactivate(null)
        }}
        maxWidthClass="max-w-md"
      >
        {confirmDeactivate && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Merchandise{' '}
              <span className="font-bold text-slate-900">
                {confirmDeactivate.nama}
              </span>{' '}
              akan dinonaktifkan (soft-delete) agar tidak dapat ditukar warga.
            </p>
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setConfirmDeactivate(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyMerchId !== null}
                onClick={() => void handleDeactivateMerch(confirmDeactivate)}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                Ya, Nonaktifkan
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Konfirmasi Tolak Penukaran (Refund Poin & Stok) */}
      <Modal
        open={Boolean(confirmTolakPenukaran)}
        title={
          confirmTolakPenukaran
            ? `Tolak Penukaran #${confirmTolakPenukaran.id}?`
            : 'Tolak Penukaran'
        }
        subtitle="Poin warga dan stok merchandise akan otomatis dikembalikan (refund)."
        onClose={() => {
          if (busyPenukaranId === null) setConfirmTolakPenukaran(null)
        }}
        maxWidthClass="max-w-md"
      >
        {confirmTolakPenukaran && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Yakin ingin menolak penukaran milik{' '}
              <span className="font-bold text-slate-900">
                {confirmTolakPenukaran.user?.nama ?? 'warga'}
              </span>
              ? Sebanyak{' '}
              <span className="font-bold text-teal-700">
                {formatAngka(confirmTolakPenukaran.totalPoin)} poin
              </span>{' '}
              dan stok item terkait akan dikembalikan secara atomik.
            </p>
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setConfirmTolakPenukaran(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyPenukaranId !== null}
                onClick={() =>
                  void handlePenukaranAction(confirmTolakPenukaran, 'tolak')
                }
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                Ya, Tolak &amp; Refund
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
