import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiRequestError, pembinaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { Modal } from '../../components/pembina/Modal'
import { TolakSetoranModal } from '../../components/pembina/TolakSetoranModal'
import { StatusBadge } from '../../components/warga/StatusBadge'
import type { SetoranItem } from '../../types/warga'
import { formatAngka, formatTanggalWaktu } from '../../utils/format'

interface TimelineStep {
  title: string
  description: string
  time?: string | null
  state: 'done' | 'current' | 'error' | 'muted'
}

function buildTimeline(setoran: SetoranItem): TimelineStep[] {
  const steps: TimelineStep[] = [
    {
      title: 'Setoran Diajukan Warga',
      description: `Diajukan oleh ${setoran.user?.nama ?? 'Warga'} ke grup ${setoran.grup?.nama ?? '-'}.`,
      time: setoran.createdAt,
      state: 'done',
    },
  ]

  if (setoran.status === 'DIBATALKAN') {
    steps.push({
      title: 'Dibatalkan oleh Warga',
      description: 'Warga membatalkan setoran sebelum diverifikasi.',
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
      description:
        'Periksa kesesuaian foto bukti dan rincian kategori, lalu pilih ACC atau Tolak.',
      state: 'current',
    })
    steps.push({
      title: 'Setoran Selesai',
      description: 'Tandai selesai setelah sampah fisik tuntas diproses.',
      state: 'muted',
    })
    return steps
  }

  steps.push({
    title: 'Disetujui Pembina (ACC)',
    description: `Stok grup dan +${formatAngka(setoran.totalPoin)} poin warga telah ditambahkan.`,
    time: setoran.verifiedAt,
    state: 'done',
  })

  steps.push({
    title: 'Setoran Selesai',
    description:
      setoran.status === 'SELESAI'
        ? 'Seluruh tahapan pengelolaan setoran telah diselesaikan.'
        : 'Menunggu Pembina menekan tombol Tandai Selesai.',
    state: setoran.status === 'SELESAI' ? 'done' : 'current',
  })

  return steps
}

export function PembinaSetoranDetailPage() {
  const { id } = useParams<{ id: string }>()

  const [setoran, setSetoran] = useState<SetoranItem | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState(0)

  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [confirmAcc, setConfirmAcc] = useState(false)
  const [tolakOpen, setTolakOpen] = useState(false)
  const [tolakError, setTolakError] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [photoZoomOpen, setPhotoZoomOpen] = useState(false)

  useEffect(() => {
    if (!id) return
    const controller = new AbortController()

    pembinaApi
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

  const handleAcc = async () => {
    if (!setoran) return
    setActionError(null)
    setSuccessMessage(null)
    setIsProcessing(true)
    try {
      const res = await pembinaApi.accSetoran(setoran.id)
      setConfirmAcc(false)
      setSuccessMessage(
        `${res.message || 'Setoran disetujui'}. Stok grup & +${formatAngka(setoran.totalPoin)} poin warga berhasil ditambahkan.`,
      )
      setReloadTick((t) => t + 1)
    } catch (err) {
      setConfirmAcc(false)
      setActionError(
        err instanceof Error ? err.message : 'Gagal menyetujui setoran.',
      )
      setReloadTick((t) => t + 1)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleTolak = async (alasan: string) => {
    if (!setoran) return
    setTolakError(null)
    setActionError(null)
    setSuccessMessage(null)
    setIsProcessing(true)
    try {
      const res = await pembinaApi.tolakSetoran(setoran.id, alasan)
      setTolakOpen(false)
      setSuccessMessage(
        res.message || 'Setoran ditolak tanpa mengubah stok maupun poin.',
      )
      setReloadTick((t) => t + 1)
    } catch (err) {
      setTolakError(
        err instanceof Error ? err.message : 'Gagal menolak setoran.',
      )
    } finally {
      setIsProcessing(false)
    }
  }

  const handleSelesai = async () => {
    if (!setoran) return
    setActionError(null)
    setSuccessMessage(null)
    setIsProcessing(true)
    try {
      const res = await pembinaApi.selesaiSetoran(setoran.id)
      setSuccessMessage(
        res.message || 'Setoran berhasil ditandai sebagai SELESAI.',
      )
      setReloadTick((t) => t + 1)
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal menyelesaikan setoran.',
      )
      setReloadTick((t) => t + 1)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/pembina/verifikasi"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-teal-700"
        >
          ← Kembali ke Cek Setoran
        </Link>

        <button
          type="button"
          onClick={() => {
            setIsLoading(true)
            setReloadTick((t) => t + 1)
          }}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-teal-300 hover:text-teal-700"
        >
          Segarkan
        </button>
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
            className="text-xs font-semibold text-teal-700 underline underline-offset-2"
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

                <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <div>
                    <dt className="inline">Warga: </dt>
                    <dd className="inline font-semibold text-slate-800">
                      {setoran.user?.nama ?? '-'}
                    </dd>
                    {setoran.user?.email && (
                      <span className="text-slate-400">
                        {' '}
                        ({setoran.user.email})
                      </span>
                    )}
                  </div>
                  <div>
                    <dt className="inline">Grup: </dt>
                    <dd className="inline font-semibold text-slate-800">
                      {setoran.grup?.nama ?? '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Diajukan: </dt>
                    <dd className="inline font-medium text-slate-700">
                      {formatTanggalWaktu(setoran.createdAt)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-xl bg-teal-50 px-4 py-3 text-left ring-1 ring-teal-200/80 sm:text-right">
                <p className="text-[11px] font-semibold tracking-wide text-teal-800 uppercase">
                  Total Poin Setoran
                </p>
                <p className="mt-0.5 text-2xl font-extrabold text-teal-700">
                  +{formatAngka(setoran.totalPoin)} Poin
                </p>
              </div>
            </div>

            {/* Banner Alasan Tolak */}
            {setoran.status === 'DITOLAK' && (
              <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4">
                <p className="text-xs font-bold tracking-wide text-rose-800 uppercase">
                  Alasan Penolakan
                </p>
                <p className="mt-1 text-sm text-rose-700">
                  {setoran.alasanTolak || 'Tidak ada keterangan tambahan.'}
                </p>
              </div>
            )}

            {/* Panel Aksi Pembina sesuai State Machine */}
            {setoran.status === 'DIAJUKAN' && (
              <div className="mt-5 border-t border-slate-100 pt-5">
                {confirmAcc ? (
                  <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-xs text-emerald-950">
                      <p className="font-bold">
                        Konfirmasi Persetujuan (ACC) Setoran #{setoran.id}
                      </p>
                      <p className="mt-0.5 text-emerald-800">
                        Stok grup akan bertambah dan{' '}
                        <span className="font-bold">
                          +{formatAngka(setoran.totalPoin)} poin
                        </span>{' '}
                        langsung diberikan ke {setoran.user?.nama ?? 'warga'}.
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => setConfirmAcc(false)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => void handleAcc()}
                        className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {isProcessing ? 'Memproses...' : 'Ya, ACC Sekarang'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                      Periksa foto bukti &amp; rincian sampah di bawah sebelum
                      memberikan keputusan.
                    </p>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => {
                          setTolakError(null)
                          setTolakOpen(true)
                        }}
                        className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
                      >
                        Tolak Setoran
                      </button>
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => setConfirmAcc(true)}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
                      >
                        Setujui (ACC) Setoran
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {setoran.status === 'DISETUJUI' && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                <p className="text-xs text-slate-600">
                  Stok &amp; poin sudah ditambahkan saat ACC. Klik tombol di
                  samping jika proses fisik sampah sudah tuntas.
                </p>
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void handleSelesai()}
                  className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-60"
                >
                  {isProcessing ? 'Memproses...' : 'Tandai Setoran Selesai'}
                </button>
              </div>
            )}

            {(setoran.status === 'SELESAI' ||
              setoran.status === 'DITOLAK' ||
              setoran.status === 'DIBATALKAN') && (
              <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-500">
                Setoran ini sudah berada pada status final (
                <span className="font-semibold text-slate-700">
                  {setoran.status}
                </span>
                ) dan bersifat hanya-baca.
              </div>
            )}
          </div>

          {/* Grid Foto + Timeline */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Foto Bukti */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-6">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Foto Bukti Setoran
                </h2>
                {setoran.fotoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoZoomOpen(true)}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Perbesar Foto
                  </button>
                )}
              </div>

              {setoran.fotoUrl ? (
                <button
                  type="button"
                  onClick={() => setPhotoZoomOpen(true)}
                  className="group relative block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                >
                  <img
                    src={setoran.fotoUrl}
                    alt={`Foto setoran #${setoran.id}`}
                    className="max-h-72 w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                  />
                </button>
              ) : (
                <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center">
                  <p className="text-sm font-semibold text-slate-500">
                    Tidak ada foto terlampir
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Warga mengajukan setoran ini tanpa unggahan foto.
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
                      ? 'bg-teal-600 ring-teal-100'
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
                      <td className="px-5 py-3.5 text-right font-bold text-teal-700">
                        +{formatAngka(item.poin)} Poin
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-teal-50/60">
                  <tr>
                    <td
                      colSpan={2}
                      className="px-5 py-3.5 text-sm font-bold text-slate-900"
                    >
                      Total Poin Setoran
                    </td>
                    <td className="px-5 py-3.5 text-right text-base font-extrabold text-teal-700">
                      +{formatAngka(setoran.totalPoin)} Poin
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* Modal Tolak */}
          <TolakSetoranModal
            key={tolakOpen ? `open-${setoran.id}` : 'closed'}
            open={tolakOpen}
            setoranId={setoran.id}
            wargaNama={setoran.user?.nama}
            isSubmitting={isProcessing}
            errorMessage={tolakError}
            onClose={() => {
              setTolakOpen(false)
              setTolakError(null)
            }}
            onSubmit={handleTolak}
          />

          {/* Modal Lightbox Foto */}
          {setoran.fotoUrl && (
            <Modal
              open={photoZoomOpen}
              title={`Foto Bukti Setoran #${setoran.id}`}
              subtitle={setoran.user?.nama ? `Warga: ${setoran.user.nama}` : undefined}
              onClose={() => setPhotoZoomOpen(false)}
              maxWidthClass="max-w-3xl"
            >
              <img
                src={setoran.fotoUrl}
                alt={`Foto setoran #${setoran.id}`}
                className="max-h-[70vh] w-full rounded-xl bg-slate-100 object-contain"
              />
            </Modal>
          )}
        </>
      )}
    </div>
  )
}
