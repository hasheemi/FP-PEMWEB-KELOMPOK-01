import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ApiRequestError, wargaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { StatusBadge } from '../../components/warga/StatusBadge'
import type { SetoranItem } from '../../types/warga'
import { formatAngka, formatTanggalWaktu } from '../../utils/format'

interface DetailLocationState {
  successMessage?: string
}

interface TimelineStep {
  title: string
  description: string
  time?: string | null
  state: 'done' | 'current' | 'error' | 'muted'
}

function buildTimeline(setoran: SetoranItem): TimelineStep[] {
  const steps: TimelineStep[] = [
    {
      title: 'Setoran Diajukan',
      description: 'Pengajuan setoran sampah diterima sistem.',
      time: setoran.createdAt,
      state: 'done',
    },
  ]

  if (setoran.status === 'DIBATALKAN') {
    steps.push({
      title: 'Dibatalkan oleh Warga',
      description: 'Pengajuan dibatalkan sebelum diverifikasi Pembina.',
      state: 'error',
    })
    return steps
  }

  if (setoran.status === 'DITOLAK') {
    steps.push({
      title: 'Ditolak oleh Pembina',
      description:
        setoran.alasanTolak || 'Setoran ditolak saat verifikasi Pembina.',
      time: setoran.verifiedAt,
      state: 'error',
    })
    return steps
  }

  if (setoran.status === 'DIAJUKAN') {
    steps.push({
      title: 'Menunggu Verifikasi Pembina',
      description: 'Pembina akan memeriksa foto dan rincian setoranmu.',
      state: 'current',
    })
    steps.push({
      title: 'Selesai',
      description: 'Proses setoran tuntas setelah disetujui.',
      state: 'muted',
    })
    return steps
  }

  steps.push({
    title: 'Disetujui Pembina (ACC)',
    description: `Stok bank sampah dan +${formatAngka(setoran.totalPoin)} poin sudah ditambahkan.`,
    time: setoran.verifiedAt,
    state: 'done',
  })

  steps.push({
    title: 'Setoran Selesai',
    description:
      setoran.status === 'SELESAI'
        ? 'Seluruh proses pengelolaan setoran telah diselesaikan.'
        : 'Menunggu Pembina menandai proses selesai.',
    state: setoran.status === 'SELESAI' ? 'done' : 'current',
  })

  return steps
}

export function SetoranDetailPage() {
  const { id } = useParams<{ id: string }>()
  const location = useLocation()
  const locationState = (location.state ?? null) as DetailLocationState | null

  const [setoran, setSetoran] = useState<SetoranItem | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(
    locationState?.successMessage ?? null,
  )
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    if (!id) return
    const controller = new AbortController()

    wargaApi
      .getSetoranDetail(id, controller.signal)
      .then((data) => {
        setSetoran(data)
        setError(null)
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        if (err instanceof ApiRequestError) {
          setError(err.message)
        } else if (err instanceof Error) {
          setError(err.message)
        } else {
          setError('Gagal memuat detail setoran.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      })

    return () => controller.abort()
  }, [id, reloadTick])

  const handleBatalkan = async () => {
    if (!setoran) return
    setActionError(null)
    setIsCancelling(true)
    try {
      const res = await wargaApi.batalSetoran(setoran.id)
      setConfirmCancel(false)
      setSuccessMessage(res.message || 'Setoran berhasil dibatalkan.')
      setReloadTick((t) => t + 1)
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setActionError(err.message)
      } else if (err instanceof Error) {
        setActionError(err.message)
      } else {
        setActionError('Gagal membatalkan setoran.')
      }
    } finally {
      setIsCancelling(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/warga/histori"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-emerald-700"
        >
          ← Kembali ke Histori Setoran
        </Link>

        {setoran?.status === 'DITOLAK' && (
          <Link
            to="/warga/setor"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            Ajukan Setoran Baru
          </Link>
        )}
      </div>

      {successMessage && (
        <AlertBanner variant="success" message={successMessage} />
      )}
      {actionError && <AlertBanner variant="error" message={actionError} />}

      {isLoading ? (
        <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-44 w-full animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : error || !setoran ? (
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <AlertBanner
            variant="error"
            message={error || 'Detail setoran tidak ditemukan.'}
          />
          <button
            type="button"
            onClick={() => {
              setIsLoading(true)
              setReloadTick((t) => t + 1)
            }}
            className="text-xs font-semibold text-emerald-700 underline underline-offset-2"
          >
            Muat ulang
          </button>
        </div>
      ) : (
        <>
          {/* Header Kartu Detail */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    Setoran #{setoran.id}
                  </h1>
                  <StatusBadge status={setoran.status} size="md" />
                </div>
                <p className="text-sm text-slate-500">
                  Grup:{' '}
                  <span className="font-semibold text-slate-700">
                    {setoran.grup?.nama ?? '-'}
                  </span>{' '}
                  • Diajukan {formatTanggalWaktu(setoran.createdAt)}
                </p>
              </div>

              <div className="rounded-xl bg-emerald-50 px-4 py-3 text-left ring-1 ring-emerald-200/80 sm:text-right">
                <p className="text-[11px] font-semibold tracking-wide text-emerald-800 uppercase">
                  Total Poin Setoran
                </p>
                <p className="mt-0.5 text-2xl font-extrabold text-emerald-700">
                  +{formatAngka(setoran.totalPoin)} Poin
                </p>
              </div>
            </div>

            {/* Banner Alasan Tolak */}
            {setoran.status === 'DITOLAK' && (
              <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4">
                <p className="text-xs font-bold tracking-wide text-rose-800 uppercase">
                  Alasan Penolakan Pembina
                </p>
                <p className="mt-1 text-sm text-rose-700">
                  {setoran.alasanTolak || 'Tidak ada keterangan tambahan.'}
                </p>
              </div>
            )}

            {/* Aksi Batalkan (Hanya saat status DIAJUKAN) */}
            {setoran.status === 'DIAJUKAN' && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                {confirmCancel ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5">
                    <p className="text-xs font-semibold text-rose-800">
                      Yakin ingin membatalkan setoran ini? Aksi tidak dapat
                      dibatalkan.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isCancelling}
                        onClick={() => setConfirmCancel(false)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Tidak
                      </button>
                      <button
                        type="button"
                        disabled={isCancelling}
                        onClick={() => void handleBatalkan()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-65"
                      >
                        {isCancelling ? 'Membatalkan...' : 'Ya, Batalkan'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                  >
                    Batalkan Setoran
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Grid Foto + Timeline */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Foto Bukti */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-6">
              <h2 className="mb-3 text-sm font-bold text-slate-900">
                Foto Bukti Setoran
              </h2>
              {setoran.fotoUrl ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  <img
                    src={setoran.fotoUrl}
                    alt={`Foto setoran #${setoran.id}`}
                    className="max-h-72 w-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center">
                  <p className="text-sm font-semibold text-slate-500">
                    Tidak ada foto terlampir
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Setoran ini diajukan tanpa unggahan foto.
                  </p>
                </div>
              )}

              {setoran.catatan && (
                <div className="mt-4 rounded-xl bg-slate-50 p-3.5">
                  <p className="text-xs font-semibold text-slate-500">
                    Catatan Warga
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {setoran.catatan}
                  </p>
                </div>
              )}
            </section>

            {/* Timeline Status */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-6">
              <h2 className="mb-4 text-sm font-bold text-slate-900">
                Timeline Status
              </h2>
              <ol className="space-y-4">
                {buildTimeline(setoran).map((step, idx, arr) => {
                  const dotColor =
                    step.state === 'done'
                      ? 'bg-emerald-600 ring-emerald-100'
                      : step.state === 'current'
                        ? 'bg-amber-500 ring-amber-100'
                        : step.state === 'error'
                          ? 'bg-rose-500 ring-rose-100'
                          : 'bg-slate-300 ring-slate-100'

                  return (
                    <li key={step.title} className="relative flex gap-3.5">
                      {idx < arr.length - 1 && (
                        <span
                          aria-hidden="true"
                          className="absolute top-5 left-2 h-full w-0.5 bg-slate-200"
                        />
                      )}
                      <span
                        className={`relative z-10 mt-1 h-4 w-4 shrink-0 rounded-full ring-4 ${dotColor}`}
                      />
                      <div className="pb-2">
                        <p className="text-sm font-bold text-slate-900">
                          {step.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {step.description}
                        </p>
                        {step.time && (
                          <p className="mt-1 text-[11px] font-medium text-slate-400">
                            {formatTanggalWaktu(step.time)}
                          </p>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>
          </div>

          {/* Tabel Rincian Item Sampah */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-slate-900">
                Rincian Kategori Sampah ({setoran.detail.length} item)
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Kategori</th>
                    <th className="px-5 py-3">Jumlah</th>
                    <th className="px-5 py-3 text-right">Poin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {setoran.detail.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-3.5 font-semibold text-slate-800">
                        {item.kategori.nama}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {formatAngka(item.jumlah)} {item.kategori.satuan}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-emerald-700">
                        +{formatAngka(item.poin)} Poin
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-emerald-50/60">
                  <tr>
                    <td
                      colSpan={2}
                      className="px-5 py-3.5 text-sm font-bold text-slate-900"
                    >
                      Total Poin Setoran
                    </td>
                    <td className="px-5 py-3.5 text-right text-base font-extrabold text-emerald-700">
                      +{formatAngka(setoran.totalPoin)} Poin
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
