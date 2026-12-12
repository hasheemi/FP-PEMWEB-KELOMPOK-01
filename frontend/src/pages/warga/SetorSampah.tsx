import { useEffect, useMemo, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiRequestError, wargaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { JoinGrupCard } from '../../components/warga/JoinGrupCard'
import { useAuth } from '../../hooks/useAuth'
import type { GrupItem, KategoriItem } from '../../types/warga'
import { formatAngka } from '../../utils/format'

interface DetailRow {
  key: string
  kategoriId: string
  jumlah: string
}

const MAX_PHOTO_BYTES = 2 * 1024 * 1024 // 2MB sesuai backend/src/config/env.js
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp']

function createEmptyRow(index: number): DetailRow {
  return {
    key: `row-${Date.now()}-${index}`,
    kategoriId: '',
    jumlah: '',
  }
}

export function SetorSampahPage() {
  const navigate = useNavigate()
  const { refreshUser } = useAuth()

  const [grupList, setGrupList] = useState<GrupItem[]>([])
  const [kategoriList, setKategoriList] = useState<KategoriItem[]>([])
  const [isLoadingMeta, setIsLoadingMeta] = useState(true)
  const [metaError, setMetaError] = useState<string | null>(null)

  const [grupId, setGrupId] = useState('')
  const [rows, setRows] = useState<DetailRow[]>(() => [createEmptyRow(0)])
  const [catatan, setCatatan] = useState('')
  const [fotoFile, setFotoFile] = useState<File | null>(null)

  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const fotoPreview = useMemo(
    () => (fotoFile ? URL.createObjectURL(fotoFile) : null),
    [fotoFile],
  )

  useEffect(() => {
    return () => {
      if (fotoPreview) URL.revokeObjectURL(fotoPreview)
    }
  }, [fotoPreview])

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      wargaApi.getGrup(controller.signal),
      wargaApi.getActiveKategori(controller.signal),
    ])
      .then(([grups, kategoris]) => {
        setGrupList(grups)
        setKategoriList(kategoris)
        if (grups.length > 0) {
          setGrupId(String(grups[0].id))
        }
        setMetaError(null)
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        if (err instanceof ApiRequestError) {
          setMetaError(err.message)
        } else if (err instanceof Error) {
          setMetaError(err.message)
        } else {
          setMetaError('Gagal memuat data grup dan kategori sampah.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingMeta(false)
        }
      })

    return () => controller.abort()
  }, [])

  const kategoriMap = new Map(kategoriList.map((k) => [String(k.id), k]))
  const selectedKategoriIds = new Set(
    rows.map((r) => r.kategoriId).filter(Boolean),
  )

  const estimatedTotalPoin = rows.reduce((sum, row) => {
    const kat = kategoriMap.get(row.kategoriId)
    const qty = Number(row.jumlah)
    if (!kat || !Number.isFinite(qty) || qty <= 0) return sum
    return sum + Math.round(kat.poinPerSatuan * qty)
  }, 0)

  const handleAddRow = () => {
    if (rows.length >= 20) return
    setRows((prev) => [...prev, createEmptyRow(prev.length)])
  }

  const handleRemoveRow = (key: string) => {
    if (rows.length <= 1) return
    setRows((prev) => prev.filter((r) => r.key !== key))
  }

  const handleRowChange = (
    key: string,
    field: 'kategoriId' | 'jumlah',
    value: string,
  ) => {
    setFormError(null)
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    )
  }

  const handlePhotoChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFormError(null)
    const file = e.target.files?.[0] ?? null
    if (!file) {
      setFotoFile(null)
      return
    }
    if (!ALLOWED_MIME.includes(file.type)) {
      setFormError('Format foto harus JPG, PNG, atau WEBP.')
      e.target.value = ''
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setFormError('Ukuran foto maksimal 2MB.')
      e.target.value = ''
      return
    }
    setFotoFile(file)
  }

  const handleJoinedGrup = (newGrup: GrupItem) => {
    setGrupList((prev) =>
      prev.some((g) => g.id === newGrup.id) ? prev : [...prev, newGrup],
    )
    setGrupId(String(newGrup.id))
    void refreshUser()
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)

    if (!grupId) {
      setFormError('Pilih grup bank sampah terlebih dahulu.')
      return
    }

    const parsedDetail: { kategoriId: number; jumlah: number }[] = []
    const seen = new Set<number>()

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i]
      const katId = Number(row.kategoriId)
      const qty = Number(row.jumlah)

      if (!katId || !Number.isInteger(katId)) {
        setFormError(`Baris ke-${i + 1}: pilih kategori sampah.`)
        return
      }
      if (seen.has(katId)) {
        setFormError('Kategori sampah tidak boleh duplikat dalam satu setoran.')
        return
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        setFormError(`Baris ke-${i + 1}: jumlah harus lebih dari 0.`)
        return
      }

      seen.add(katId)
      parsedDetail.push({ kategoriId: katId, jumlah: qty })
    }

    if (parsedDetail.length === 0) {
      setFormError('Tambahkan minimal 1 item sampah untuk disetor.')
      return
    }

    const formData = new FormData()
    formData.append('grupId', grupId)
    formData.append('detail', JSON.stringify(parsedDetail))
    if (catatan.trim()) {
      formData.append('catatan', catatan.trim())
    }
    if (fotoFile) {
      formData.append('foto', fotoFile)
    }

    setIsSubmitting(true)
    try {
      const created = await wargaApi.createSetoran(formData)
      void refreshUser()
      navigate(`/warga/setoran/${created.id}`, {
        replace: true,
        state: {
          successMessage:
            'Setoran sampah berhasil diajukan dan sedang menunggu verifikasi Pembina.',
        },
      })
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFormError(err.message)
      } else if (err instanceof Error) {
        setFormError(err.message)
      } else {
        setFormError('Gagal mengirim setoran. Silakan coba lagi.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Setor Sampah
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Ajukan setoran sampah terpilah beserta foto bukti untuk diverifikasi
            Pembina.
          </p>
        </div>

        <Link
          to="/warga/histori"
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700"
        >
          Lihat Histori
        </Link>
      </div>

      {metaError && <AlertBanner variant="error" message={metaError} />}

      {isLoadingMeta ? (
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
          <div className="h-24 w-full animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : grupList.length === 0 ? (
        <div className="space-y-4">
          <AlertBanner
            variant="info"
            message="Kamu belum tergabung ke grup bank sampah mana pun. Bergabunglah terlebih dahulu dengan kode undangan dari Pembina sebelum menyetor."
          />
          <JoinGrupCard onJoined={handleJoinedGrup} />
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:p-7"
        >
          {formError && <AlertBanner variant="error" message={formError} />}

          {/* Pilih Grup */}
          <div className="space-y-1.5">
            <label
              htmlFor="setor-grup"
              className="block text-sm font-semibold text-slate-700"
            >
              Grup Bank Sampah <span className="text-rose-500">*</span>
            </label>
            <select
              id="setor-grup"
              value={grupId}
              onChange={(e) => setGrupId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            >
              {grupList.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama} ({g.kodeUndangan})
                </option>
              ))}
            </select>
          </div>

          {/* Detail Kategori Sampah (Induk-Detail) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-700">
                  Rincian Sampah yang Disetor{' '}
                  <span className="text-rose-500">*</span>
                </p>
                <p className="text-xs text-slate-500">
                  Kamu bisa menambahkan beberapa kategori sampah dalam satu
                  setoran.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddRow}
                disabled={
                  rows.length >= 20 || rows.length >= kategoriList.length
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                + Tambah Kategori
              </button>
            </div>

            {kategoriList.length === 0 ? (
              <AlertBanner
                variant="info"
                message="Belum ada kategori sampah aktif. Hubungi Pembina untuk menambahkan kategori sampah terlebih dahulu."
              />
            ) : (
              <div className="space-y-3">
                {rows.map((row, idx) => {
                  const selectedKat = kategoriMap.get(row.kategoriId)
                  const qtyNum = Number(row.jumlah)
                  const rowPoin =
                    selectedKat && Number.isFinite(qtyNum) && qtyNum > 0
                      ? Math.round(selectedKat.poinPerSatuan * qtyNum)
                      : 0

                  return (
                    <div
                      key={row.key}
                      className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-12 sm:items-end"
                    >
                      <div className="space-y-1 sm:col-span-6">
                        <label
                          htmlFor={`kat-${row.key}`}
                          className="block text-xs font-semibold text-slate-600"
                        >
                          Kategori #{idx + 1}
                        </label>
                        <select
                          id={`kat-${row.key}`}
                          value={row.kategoriId}
                          onChange={(e) =>
                            handleRowChange(row.key, 'kategoriId', e.target.value)
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                        >
                          <option value="">-- Pilih kategori sampah --</option>
                          {kategoriList.map((kat) => {
                            const katIdStr = String(kat.id)
                            const takenByOther =
                              selectedKategoriIds.has(katIdStr) &&
                              row.kategoriId !== katIdStr
                            return (
                              <option
                                key={kat.id}
                                value={katIdStr}
                                disabled={takenByOther}
                              >
                                {kat.nama} ({formatAngka(kat.poinPerSatuan)}{' '}
                                poin/{kat.satuan})
                                {takenByOther ? ' — sudah dipilih' : ''}
                              </option>
                            )
                          })}
                        </select>
                      </div>

                      <div className="space-y-1 sm:col-span-3">
                        <label
                          htmlFor={`qty-${row.key}`}
                          className="block text-xs font-semibold text-slate-600"
                        >
                          Jumlah ({selectedKat?.satuan ?? 'Satuan'})
                        </label>
                        <input
                          id={`qty-${row.key}`}
                          type="number"
                          min="0.1"
                          step={selectedKat?.satuan === 'PCS' ? '1' : '0.1'}
                          placeholder={
                            selectedKat?.satuan === 'PCS' ? 'Contoh: 2' : 'Contoh: 1.5'
                          }
                          value={row.jumlah}
                          onChange={(e) =>
                            handleRowChange(row.key, 'jumlah', e.target.value)
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 sm:col-span-3 sm:justify-end">
                        <div className="text-left sm:text-right">
                          <p className="text-[11px] text-slate-400">Estimasi</p>
                          <p className="text-sm font-bold text-emerald-700">
                            +{formatAngka(rowPoin)} Poin
                          </p>
                        </div>

                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveRow(row.key)}
                            aria-label={`Hapus baris kategori ${idx + 1}`}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <svg
                              className="h-4 w-4"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                              <path d="M10 11v6" />
                              <path d="M14 11v6" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Estimasi Total Poin */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
              <div>
                <p className="text-xs font-semibold text-emerald-900">
                  Estimasi Total Poin Setoran
                </p>
                <p className="text-[11px] text-emerald-700">
                  Total poin final dihitung otomatis di server dan masuk ke saldo
                  setelah di-ACC Pembina.
                </p>
              </div>
              <p className="text-xl font-extrabold text-emerald-700">
                +{formatAngka(estimatedTotalPoin)} Poin
              </p>
            </div>
          </div>

          {/* Upload Foto Bukti */}
          <div className="space-y-2">
            <label
              htmlFor="setor-foto"
              className="block text-sm font-semibold text-slate-700"
            >
              Foto Bukti Sampah (Opsional)
            </label>

            {fotoPreview ? (
              <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
                <img
                  src={fotoPreview}
                  alt="Preview foto sampah"
                  className="mx-auto max-h-60 rounded-lg object-contain"
                />
                <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                  <span className="truncate font-medium">
                    {fotoFile?.name} (
                    {((fotoFile?.size ?? 0) / 1024).toFixed(0)} KB)
                  </span>
                  <button
                    type="button"
                    onClick={() => setFotoFile(null)}
                    className="shrink-0 font-semibold text-rose-600 hover:underline"
                  >
                    Hapus Foto
                  </button>
                </div>
              </div>
            ) : (
              <label
                htmlFor="setor-foto"
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-6 py-7 text-center transition hover:border-emerald-400 hover:bg-emerald-50/40"
              >
                <svg
                  className="h-8 w-8 text-slate-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  Klik untuk unggah foto sampah
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Format JPG, PNG, atau WEBP (maksimal 2MB)
                </p>
                <input
                  id="setor-foto"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {/* Catatan */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="setor-catatan"
                className="block text-sm font-semibold text-slate-700"
              >
                Catatan (Opsional)
              </label>
              <span className="text-xs text-slate-400">
                {catatan.length}/500
              </span>
            </div>
            <textarea
              id="setor-catatan"
              rows={3}
              maxLength={500}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Botol plastik sudah dibersihkan dan dipisahkan tutupnya."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>

          {/* Submit */}
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
            <Link
              to="/warga/dashboard"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Batal
            </Link>
            <button
              type="submit"
              disabled={isSubmitting || kategoriList.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {isSubmitting && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              )}
              {isSubmitting ? 'Mengirim Setoran...' : 'Ajukan Setoran'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
