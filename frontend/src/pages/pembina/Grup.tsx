import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiRequestError, pembinaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { Modal } from '../../components/pembina/Modal'
import type { GrupItem } from '../../types/warga'
import { formatAngka, formatTanggal } from '../../utils/format'

export function GrupPage() {
  const [grups, setGrups] = useState<GrupItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)
  const [feedback, setFeedback] = useState<{
    variant: 'success' | 'error'
    message: string
  } | null>(null)
  const [copiedId, setCopiedId] = useState<number | null>(null)

  // Modal Buat Grup
  const [modalOpen, setModalOpen] = useState(false)
  const [nama, setNama] = useState('')
  const [alamat, setAlamat] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    pembinaApi
      .getGrup(controller.signal)
      .then((data) => {
        setGrups(data)
        setError(null)
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat daftar grup bank sampah.',
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [reloadTick])

  const openModal = () => {
    setNama('')
    setAlamat('')
    setFieldErrors({})
    setFormError(null)
    setModalOpen(true)
  }

  const closeModal = () => {
    if (isSubmitting) return
    setModalOpen(false)
  }

  const handleCreateGrup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    const trimmedNama = nama.trim()
    const trimmedAlamat = alamat.trim()

    if (trimmedNama.length < 2) {
      nextErrors.nama = 'Nama grup minimal 2 karakter.'
    } else if (trimmedNama.length > 100) {
      nextErrors.nama = 'Nama grup maksimal 100 karakter.'
    }
    if (trimmedAlamat.length > 255) {
      nextErrors.alamat = 'Alamat maksimal 255 karakter.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    setFieldErrors({})
    setFormError(null)
    setIsSubmitting(true)

    try {
      const created = await pembinaApi.createGrup({
        nama: trimmedNama,
        alamat: trimmedAlamat || undefined,
      })
      setModalOpen(false)
      setFeedback({
        variant: 'success',
        message: `Grup "${created.nama}" berhasil dibuat dengan kode undangan ${created.kodeUndangan}.`,
      })
      setIsLoading(true)
      setReloadTick((t) => t + 1)
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFormError(err.message)
        if (err.fieldErrors) setFieldErrors(err.fieldErrors)
      } else if (err instanceof Error) {
        setFormError(err.message)
      } else {
        setFormError('Gagal membuat grup baru.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleCopyKode = async (item: GrupItem) => {
    try {
      await navigator.clipboard.writeText(item.kodeUndangan)
      setCopiedId(item.id)
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === item.id ? null : curr))
      }, 2000)
    } catch {
      setFeedback({
        variant: 'error',
        message: `Gagal menyalin otomatis. Salin kode secara manual: ${item.kodeUndangan}`,
      })
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Kelola Grup &amp; Kode Undangan
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Buat grup bank sampah RT/RW/Desa dan bagikan kode undangan unik 6
            karakter kepada warga.
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800"
        >
          + Buat Grup Baru
        </button>
      </div>

      {feedback && (
        <AlertBanner variant={feedback.variant} message={feedback.message} />
      )}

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

      {/* Konten Daftar Grup */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="h-52 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-6"
            >
              <div className="h-5 w-44 rounded bg-slate-200" />
              <div className="mt-3 h-3 w-64 rounded bg-slate-100" />
              <div className="mt-6 h-14 w-full rounded-xl bg-slate-100" />
            </div>
          ))}
        </div>
      ) : grups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center shadow-xs">
          <p className="text-base font-bold text-slate-800">
            Belum ada grup bank sampah
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Buat grup bank sampah pertamamu sekarang. Sistem akan otomatis
            membuatkan kode undangan 6 karakter untuk dibagikan kepada warga.
          </p>
          <button
            type="button"
            onClick={openModal}
            className="mt-5 rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800"
          >
            + Buat Grup Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {grups.map((g) => (
            <article
              key={g.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-teal-200"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-extrabold text-slate-900">
                      {g.nama}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {g.alamat || 'Alamat belum dicantumkan'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700 ring-1 ring-teal-200">
                    {formatAngka(g._count?.anggota ?? 0)} Anggota
                  </span>
                </div>

                {/* Box Kode Undangan */}
                <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-teal-200/80 bg-teal-50/60 px-4 py-3">
                  <div>
                    <p className="text-[11px] font-semibold tracking-wide text-teal-800 uppercase">
                      Kode Undangan Warga
                    </p>
                    <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-widest text-teal-900">
                      {g.kodeUndangan}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyKode(g)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      copiedId === g.id
                        ? 'bg-emerald-600 text-white'
                        : 'border border-teal-300 bg-white text-teal-800 hover:bg-teal-700 hover:text-white'
                    }`}
                  >
                    {copiedId === g.id ? 'Tersalin!' : 'Salin Kode'}
                  </button>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs">
                <span className="text-slate-400">
                  Dibuat {formatTanggal(g.createdAt)}
                </span>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/pembina/anggota?grupId=${g.id}`}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                  >
                    Lihat Anggota
                  </Link>
                  <Link
                    to={`/pembina/verifikasi?status=DIAJUKAN&grupId=${g.id}`}
                    className="rounded-lg bg-teal-700 px-3 py-1.5 font-semibold text-white transition hover:bg-teal-800"
                  >
                    Cek Setoran
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal Buat Grup */}
      <Modal
        open={modalOpen}
        title="Buat Grup Bank Sampah Baru"
        subtitle="Kode undangan unik 6 karakter akan otomatis dibuat oleh server."
        onClose={closeModal}
      >
        <form onSubmit={handleCreateGrup} className="space-y-4">
          {formError && <AlertBanner variant="error" message={formError} />}

          <div className="space-y-1.5">
            <label
              htmlFor="grup-nama"
              className="block text-sm font-semibold text-slate-700"
            >
              Nama Grup / Bank Sampah <span className="text-rose-500">*</span>
            </label>
            <input
              id="grup-nama"
              type="text"
              value={nama}
              onChange={(e) => {
                setNama(e.target.value)
                if (fieldErrors.nama) {
                  setFieldErrors((prev) => ({ ...prev, nama: '' }))
                }
              }}
              placeholder="Contoh: Bank Sampah Melati RT 05"
              disabled={isSubmitting}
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

          <div className="space-y-1.5">
            <label
              htmlFor="grup-alamat"
              className="block text-sm font-semibold text-slate-700"
            >
              Alamat / Wilayah RT-RW (Opsional)
            </label>
            <textarea
              id="grup-alamat"
              rows={2}
              value={alamat}
              onChange={(e) => {
                setAlamat(e.target.value)
                if (fieldErrors.alamat) {
                  setFieldErrors((prev) => ({ ...prev, alamat: '' }))
                }
              }}
              placeholder="Contoh: Jl. Melati No. 12, RT 05 / RW 02, Kel. Sukamaju"
              disabled={isSubmitting}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
            />
            {fieldErrors.alamat && (
              <p className="text-xs font-medium text-rose-600">
                {fieldErrors.alamat}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={closeModal}
              disabled={isSubmitting}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-800 disabled:opacity-60"
            >
              {isSubmitting ? 'Membuat Grup...' : 'Buat Grup'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
