import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ApiRequestError, pembinaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { Modal } from '../../components/pembina/Modal'
import { Pagination } from '../../components/pembina/Pagination'
import type { KategoriItem, PaginationMeta, Satuan } from '../../types/warga'
import { formatAngka, formatTanggal } from '../../utils/format'

interface KategoriFormState {
  nama: string
  satuan: Satuan
  poinPerSatuan: string
  isActive: boolean
}

const EMPTY_FORM: KategoriFormState = {
  nama: '',
  satuan: 'KG',
  poinPerSatuan: '',
  isActive: true,
}

export function KategoriPage() {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState<'' | 'true' | 'false'>('')
  const [page, setPage] = useState(1)
  const [reloadTick, setReloadTick] = useState(0)

  const [rows, setRows] = useState<KategoriItem[]>([])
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

  // Modal Tambah / Edit
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<KategoriItem | null>(null)
  const [form, setForm] = useState<KategoriFormState>(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // Modal Konfirmasi Nonaktifkan (soft-delete)
  const [confirmDeactivate, setConfirmDeactivate] =
    useState<KategoriItem | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  // Debounce pencarian
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 350)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  // Fetch daftar kategori
  useEffect(() => {
    const controller = new AbortController()

    pembinaApi
      .getKategoriList(
        {
          search: debouncedSearch,
          isActive: activeFilter,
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
          setError('Gagal memuat daftar kategori sampah.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [debouncedSearch, activeFilter, page, reloadTick])

  const openCreateModal = () => {
    setEditingItem(null)
    setForm(EMPTY_FORM)
    setFieldErrors({})
    setFormError(null)
    setModalOpen(true)
  }

  const openEditModal = (item: KategoriItem) => {
    setEditingItem(item)
    setForm({
      nama: item.nama,
      satuan: item.satuan,
      poinPerSatuan: String(item.poinPerSatuan),
      isActive: item.isActive,
    })
    setFieldErrors({})
    setFormError(null)
    setModalOpen(true)
  }

  const closeFormModal = () => {
    if (isSaving) return
    setModalOpen(false)
    setEditingItem(null)
    setFormError(null)
    setFieldErrors({})
  }

  const handleSubmitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}

    const trimmedNama = form.nama.trim()
    const poinNum = Number(form.poinPerSatuan)

    if (trimmedNama.length < 2) {
      nextErrors.nama = 'Nama kategori minimal 2 karakter.'
    } else if (trimmedNama.length > 100) {
      nextErrors.nama = 'Nama kategori maksimal 100 karakter.'
    }

    if (!Number.isInteger(poinNum) || poinNum <= 0) {
      nextErrors.poinPerSatuan = 'Poin per satuan harus bilangan bulat > 0.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    setFormError(null)
    setIsSaving(true)

    try {
      if (editingItem) {
        await pembinaApi.updateKategori(editingItem.id, {
          nama: trimmedNama,
          satuan: form.satuan,
          poinPerSatuan: poinNum,
          isActive: form.isActive,
        })
        setFeedback({
          variant: 'success',
          message: `Kategori "${trimmedNama}" berhasil diperbarui.`,
        })
      } else {
        await pembinaApi.createKategori({
          nama: trimmedNama,
          satuan: form.satuan,
          poinPerSatuan: poinNum,
          isActive: true,
        })
        setFeedback({
          variant: 'success',
          message: `Kategori baru "${trimmedNama}" berhasil ditambahkan.`,
        })
      }
      setModalOpen(false)
      setEditingItem(null)
      setIsLoading(true)
      setReloadTick((t) => t + 1)
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFormError(err.message)
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
      } else if (err instanceof Error) {
        setFormError(err.message)
      } else {
        setFormError('Gagal menyimpan kategori sampah.')
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleSoftDelete = async (item: KategoriItem) => {
    setBusyId(item.id)
    setFeedback(null)
    try {
      const res = await pembinaApi.deleteKategori(item.id)
      setConfirmDeactivate(null)
      setFeedback({
        variant: 'success',
        message:
          res.message ||
          `Kategori "${item.nama}" dinonaktifkan dan tidak tampil di form setor warga.`,
      })
      setIsLoading(true)
      setReloadTick((t) => t + 1)
    } catch (err) {
      setConfirmDeactivate(null)
      setFeedback({
        variant: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal menonaktifkan kategori.',
      })
    } finally {
      setBusyId(null)
    }
  }

  const handleActivate = async (item: KategoriItem) => {
    setBusyId(item.id)
    setFeedback(null)
    try {
      await pembinaApi.updateKategori(item.id, { isActive: true })
      setFeedback({
        variant: 'success',
        message: `Kategori "${item.nama}" diaktifkan kembali.`,
      })
      setIsLoading(true)
      setReloadTick((t) => t + 1)
    } catch (err) {
      setFeedback({
        variant: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Gagal mengaktifkan kembali kategori.',
      })
    } finally {
      setBusyId(null)
    }
  }

  const hasActiveFilter = Boolean(searchInput.trim() || activeFilter)

  const handleResetFilters = () => {
    setIsLoading(true)
    setSearchInput('')
    setDebouncedSearch('')
    setActiveFilter('')
    setPage(1)
  }

  const parsedPreviewPoin = Number(form.poinPerSatuan)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Kategori Setoran Sampah
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Atur jenis sampah, satuan, dan nilai poin. Hanya kategori{' '}
            <span className="font-semibold text-teal-700">Aktif</span> yang
            muncul di form setor warga.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Tambah Kategori
        </button>
      </div>

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} />
      )}

      {/* Toolbar Pencarian & Filter */}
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
              value={searchInput}
              onChange={(e) => {
                setIsLoading(true)
                setSearchInput(e.target.value)
              }}
              placeholder="Cari nama kategori sampah..."
              aria-label="Cari kategori sampah"
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
            />
          </div>

          <div className="sm:col-span-5">
            <select
              value={activeFilter}
              onChange={(e) => {
                setIsLoading(true)
                setActiveFilter(e.target.value as '' | 'true' | 'false')
                setPage(1)
              }}
              aria-label="Filter status kategori"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
            >
              <option value="">Semua Status</option>
              <option value="true">Aktif (tampil di Warga)</option>
              <option value="false">Nonaktif (arsip)</option>
            </select>
          </div>
        </div>

        {hasActiveFilter && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
            <span className="text-slate-500">
              Menampilkan {formatAngka(meta.total)} kategori sesuai filter.
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-semibold text-teal-700 hover:underline"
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
            className="text-xs font-semibold text-teal-700 underline underline-offset-2"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* Tabel Kategori */}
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
                ? 'Tidak ada kategori yang cocok'
                : 'Belum ada kategori sampah'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {hasActiveFilter
                ? 'Coba ubah kata kunci pencarian atau reset filter.'
                : 'Tambahkan kategori sampah seperti Botol Plastik, Kardus, atau Elektronik agar warga dapat menyetor.'}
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
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  + Tambah Kategori Pertama
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Nama Kategori</th>
                    <th className="px-5 py-3.5">Satuan</th>
                    <th className="px-5 py-3.5">Poin / Satuan</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Dibuat</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {rows.map((item) => (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4 font-bold text-slate-900">
                        {item.nama}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-700">
                          {item.satuan}
                        </span>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap font-bold text-teal-700">
                        {formatAngka(item.poinPerSatuan)} Poin / {item.satuan}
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
                            disabled={busyId === item.id}
                            onClick={() => openEditModal(item)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 disabled:opacity-50"
                          >
                            Edit
                          </button>

                          {item.isActive ? (
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => setConfirmDeactivate(item)}
                              className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                            >
                              Nonaktifkan
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => void handleActivate(item)}
                              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-50"
                            >
                              {busyId === item.id ? 'Memproses...' : 'Aktifkan'}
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
              meta={meta}
              itemLabel="kategori"
              onPageChange={(nextPage) => {
                setIsLoading(true)
                setPage(nextPage)
              }}
            />
          </>
        )}
      </div>

      {/* Modal Tambah / Edit Kategori */}
      <Modal
        open={modalOpen}
        title={
          editingItem
            ? `Edit Kategori: ${editingItem.nama}`
            : 'Tambah Kategori Sampah Baru'
        }
        subtitle="Kategori aktif akan langsung tersedia pada dropdown setor sampah warga."
        onClose={closeFormModal}
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          {formError && <AlertBanner variant="error" message={formError} />}

          <div className="space-y-1.5">
            <label
              htmlFor="kategori-nama"
              className="block text-sm font-semibold text-slate-700"
            >
              Nama Kategori <span className="text-rose-500">*</span>
            </label>
            <input
              id="kategori-nama"
              type="text"
              value={form.nama}
              onChange={(e) => {
                setForm((prev) => ({ ...prev, nama: e.target.value }))
                if (fieldErrors.nama) {
                  setFieldErrors((prev) => ({ ...prev, nama: '' }))
                }
              }}
              placeholder="Contoh: Botol Plastik PET, Kardus, Besi"
              disabled={isSaving}
              className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                fieldErrors.nama
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                  : 'border-slate-300 focus:border-teal-600 focus:ring-teal-200'
              }`}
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
                htmlFor="kategori-satuan"
                className="block text-sm font-semibold text-slate-700"
              >
                Satuan <span className="text-rose-500">*</span>
              </label>
              <select
                id="kategori-satuan"
                value={form.satuan}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    satuan: e.target.value as Satuan,
                  }))
                }
                disabled={isSaving}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
              >
                <option value="KG">KG (Kilogram)</option>
                <option value="PCS">PCS (Satuan / Unit)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kategori-poin"
                className="block text-sm font-semibold text-slate-700"
              >
                Poin per Satuan <span className="text-rose-500">*</span>
              </label>
              <input
                id="kategori-poin"
                type="number"
                min={1}
                step={1}
                value={form.poinPerSatuan}
                onChange={(e) => {
                  setForm((prev) => ({
                    ...prev,
                    poinPerSatuan: e.target.value,
                  }))
                  if (fieldErrors.poinPerSatuan) {
                    setFieldErrors((prev) => ({ ...prev, poinPerSatuan: '' }))
                  }
                }}
                placeholder="Contoh: 100"
                disabled={isSaving}
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  fieldErrors.poinPerSatuan
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-teal-600 focus:ring-teal-200'
                }`}
              />
              {fieldErrors.poinPerSatuan && (
                <p className="text-xs font-medium text-rose-600">
                  {fieldErrors.poinPerSatuan}
                </p>
              )}
            </div>
          </div>

          {Number.isInteger(parsedPreviewPoin) && parsedPreviewPoin > 0 && (
            <div className="rounded-xl border border-teal-200/80 bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-900">
              Simulasi perhitungan:{' '}
              <span className="font-bold">
                2 {form.satuan} = {formatAngka(parsedPreviewPoin * 2)} Poin
              </span>
            </div>
          )}

          {editingItem && (
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  Status Kategori Aktif
                </p>
                <p className="text-xs text-slate-500">
                  Nonaktifkan jika tidak ingin tampil di dropdown warga.
                </p>
              </div>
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
              onClick={closeFormModal}
              disabled={isSaving}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-60"
            >
              {isSaving
                ? 'Menyimpan...'
                : editingItem
                  ? 'Simpan Perubahan'
                  : 'Tambah Kategori'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Soft-Delete */}
      <Modal
        open={Boolean(confirmDeactivate)}
        title="Nonaktifkan Kategori?"
        subtitle="Kategori menggunakan soft-delete agar histori setoran sebelumnya tetap aman."
        onClose={() => {
          if (busyId === null) setConfirmDeactivate(null)
        }}
        maxWidthClass="max-w-md"
      >
        {confirmDeactivate && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Kategori{' '}
              <span className="font-bold text-slate-900">
                {confirmDeactivate.nama}
              </span>{' '}
              akan ditandai sebagai <span className="font-semibold">Nonaktif</span>{' '}
              dan tidak lagi muncul pada dropdown setor sampah warga. Kamu bisa
              mengaktifkannya kembali kapan saja.
            </p>
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => setConfirmDeactivate(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void handleSoftDelete(confirmDeactivate)}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {busyId === confirmDeactivate.id
                  ? 'Memproses...'
                  : 'Ya, Nonaktifkan'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
