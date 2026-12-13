import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiRequestError, wargaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { JoinGrupCard } from '../../components/warga/JoinGrupCard'
import { StatusBadge } from '../../components/warga/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
import type {
  DashboardWargaData,
  GrupItem,
  StatusPenukaran,
  StatusSetoran,
} from '../../types/warga'
import {
  formatAngka,
  formatBulanSingkat,
  formatTanggal,
} from '../../utils/format'

const STATUS_LIST: { key: StatusSetoran; label: string; accent: string }[] = [
  { key: 'DIAJUKAN', label: 'Diajukan', accent: 'text-amber-700 bg-amber-50 border-amber-200' },
  { key: 'DISETUJUI', label: 'Disetujui', accent: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  { key: 'SELESAI', label: 'Selesai', accent: 'text-teal-700 bg-teal-50 border-teal-200' },
  { key: 'DITOLAK', label: 'Ditolak', accent: 'text-rose-700 bg-rose-50 border-rose-200' },
  { key: 'DIBATALKAN', label: 'Dibatalkan', accent: 'text-slate-700 bg-slate-100 border-slate-200' },
]

export function WargaDashboardPage() {
  const { user, refreshUser } = useAuth()

  const [dashboard, setDashboard] = useState<DashboardWargaData | null>(null)
  const [grupList, setGrupList] = useState<GrupItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [chartMetric, setChartMetric] = useState<'jumlahSetoran' | 'totalPoin'>(
    'jumlahSetoran',
  )

  const loadDashboard = useCallback((signal?: AbortSignal) => {
    return Promise.all([
      wargaApi.getDashboard(signal),
      wargaApi.getGrup(signal),
    ])
      .then(([dashData, grups]) => {
        setDashboard(dashData)
        setGrupList(grups)
        setError(null)
        setLastUpdated(new Date())
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        if (err instanceof ApiRequestError) {
          setError(err.message)
        } else if (err instanceof Error) {
          setError(err.message)
        } else {
          setError('Gagal memuat data dashboard.')
        }
      })
      .finally(() => {
        if (!signal?.aborted) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      })
  }, [])

  const handleManualRefresh = () => {
    setIsRefreshing(true)
    void loadDashboard()
  }

  // Fetch awal + auto-refresh setiap 20 detik sesuai PRD (FR-D3)
  useEffect(() => {
    const controller = new AbortController()
    void loadDashboard(controller.signal)

    const timer = window.setInterval(() => {
      void loadDashboard()
    }, 20000)

    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [loadDashboard])

  // Sinkronkan saldo poin di sidebar jika berubah setelah diverifikasi pembina
  useEffect(() => {
    if (dashboard && user && dashboard.poin !== user.poin) {
      void refreshUser()
    }
  }, [dashboard, user, refreshUser])

  const totalSetoran = dashboard
    ? Object.values(dashboard.perStatus).reduce((sum, n) => sum + n, 0)
    : 0

  const maxChartValue = dashboard
    ? Math.max(
        1,
        ...dashboard.grafik6Bulan.map((item) =>
          chartMetric === 'jumlahSetoran' ? item.jumlahSetoran : item.totalPoin,
        ),
      )
    : 1

  const handleGroupJoined = (newGrup: GrupItem) => {
    setGrupList((prev) =>
      prev.some((g) => g.id === newGrup.id) ? prev : [...prev, newGrup],
    )
    void refreshUser()
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Halo, {user?.nama ?? 'Warga'}!
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Pantau perkembangan poin, total sampah, dan status setoranmu secara
            otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:text-emerald-700 disabled:opacity-60"
          >
            <svg
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </svg>
            {isRefreshing ? 'Memperbarui...' : 'Perbarui'}
          </button>

          <Link
            to="/warga/setor"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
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
            Setor Sampah
          </Link>
        </div>
      </div>

      {/* Info auto-refresh */}
      {lastUpdated && (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span>
            Auto-refresh aktif (tiap 20 detik) • Terakhir diperbarui{' '}
            {lastUpdated.toLocaleTimeString('id-ID')}
          </span>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="space-y-2">
          <AlertBanner variant="error" message={error} />
          <button
            type="button"
            onClick={handleManualRefresh}
            className="text-xs font-semibold text-emerald-700 underline underline-offset-2"
          >
            Coba muat ulang
          </button>
        </div>
      )}

      {/* Loading State */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5"
            >
              <div className="h-3 w-24 rounded bg-slate-200" />
              <div className="mt-4 h-7 w-32 rounded bg-slate-200" />
            </div>
          ))}
        </div>
      ) : dashboard ? (
        <>
          {/* Kartu Statistik Utama */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-600 to-teal-600 p-5 text-white shadow-xs">
              <p className="text-xs font-semibold tracking-wide text-emerald-100 uppercase">
                Saldo Poin
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight">
                {formatAngka(dashboard.poin)}
              </p>
              <p className="mt-1 text-xs text-emerald-100/90">
                {formatAngka(dashboard.poinMasuk)} masuk ·{' '}
                {formatAngka(dashboard.poinDipakai)} dipakai
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Total Sampah (Kg)
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                {formatAngka(dashboard.totalKg)}{' '}
                <span className="text-base font-semibold text-slate-500">
                  kg
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Dari setoran disetujui &amp; selesai
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Total Setoran
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                {formatAngka(totalSetoran)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Seluruh pengajuan setoran
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Menunggu Verifikasi
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight text-amber-600">
                {formatAngka(dashboard.perStatus.DIAJUKAN ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Menunggu ACC dari Pembina
              </p>
            </div>
          </div>

          {/* Ringkasan per Status */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Jumlah Setoran per Status
              </h2>
              <span className="text-xs text-slate-400">
                Klik status untuk memfilter histori
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {STATUS_LIST.map((item) => (
                <Link
                  key={item.key}
                  to={`/warga/histori?status=${item.key}`}
                  className={`rounded-xl border px-3.5 py-3 transition hover:shadow-xs ${item.accent}`}
                >
                  <p className="text-xs font-semibold">{item.label}</p>
                  <p className="mt-1 text-2xl font-extrabold">
                    {formatAngka(dashboard.perStatus[item.key] ?? 0)}
                  </p>
                </Link>
              ))}
            </div>
          </section>

          {/* Grid Grafik 6 Bulan + Grup Saya */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Grafik Setoran 6 Bulan */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Grafik Setoran 6 Bulan Terakhir
                  </h2>
                  <p className="text-xs text-slate-500">
                    Rekap aktivitas setoran per bulan
                  </p>
                </div>

                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setChartMetric('jumlahSetoran')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      chartMetric === 'jumlahSetoran'
                        ? 'bg-white text-emerald-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Jumlah Setoran
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMetric('totalPoin')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      chartMetric === 'totalPoin'
                        ? 'bg-white text-emerald-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Total Poin
                  </button>
                </div>
              </div>

              <div className="grid h-52 grid-cols-6 items-end gap-3 pt-4">
                {dashboard.grafik6Bulan.map((item) => {
                  const value =
                    chartMetric === 'jumlahSetoran'
                      ? item.jumlahSetoran
                      : item.totalPoin
                  const heightPct =
                    value > 0 ? Math.max(12, Math.round((value / maxChartValue) * 100)) : 4

                  return (
                    <div
                      key={item.bulan}
                      className="flex h-full flex-col items-center justify-end gap-2"
                    >
                      <span className="text-xs font-bold text-slate-700">
                        {formatAngka(value)}
                      </span>
                      <div className="flex h-36 w-full items-end justify-center rounded-xl bg-slate-100/80 p-1">
                        <div
                          style={{ height: `${heightPct}%` }}
                          title={`${formatBulanSingkat(item.bulan)}: ${item.jumlahSetoran} setoran (${item.totalPoin} poin)`}
                          className={`w-full rounded-lg transition-all duration-300 ${
                            value > 0
                              ? 'bg-gradient-to-t from-emerald-600 to-emerald-400'
                              : 'bg-slate-200'
                          }`}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        {formatBulanSingkat(item.bulan)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* Grup Bank Sampah & Form Join */}
            <div className="space-y-4 lg:col-span-5">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    Grup Bank Sampah Saya
                  </h2>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    {grupList.length} Grup
                  </span>
                </div>

                {grupList.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-500">
                    Kamu belum tergabung ke grup bank sampah mana pun. Masukkan
                    kode undangan dari Pembina di bawah untuk mulai menyetor.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {grupList.map((g) => (
                      <li
                        key={g.id}
                        className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {g.nama}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {g.alamat || 'Alamat belum diisi'}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg bg-white px-2 py-1 font-mono text-xs font-bold text-emerald-700 ring-1 ring-slate-200">
                          {g.kodeUndangan}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <JoinGrupCard onJoined={handleGroupJoined} compact />
            </div>
          </div>

          {/* Histori Terbaru */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Histori Setoran Terbaru
                </h2>
                <p className="text-xs text-slate-500">
                  5 pengajuan setoran terakhir milikmu
                </p>
              </div>
              <Link
                to="/warga/histori"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Lihat semua →
              </Link>
            </div>

            {dashboard.historiTerbaru.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  Belum ada setoran sampah
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Mulai setor sampah terpilah pertamamu untuk mengumpulkan poin.
                </p>
                <Link
                  to="/warga/setor"
                  className="mt-4 inline-flex items-center rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                >
                  Buat Setoran Pertama
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {dashboard.historiTerbaru.map((item) => (
                  <Link
                    key={item.id}
                    to={`/warga/setoran/${item.id}`}
                    className="flex flex-col gap-2 py-3.5 transition hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between sm:px-2 sm:rounded-xl"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          Setoran #{item.id}
                        </span>
                        <StatusBadge status={item.status} />
                        {item.grup?.nama && (
                          <span className="text-xs text-slate-500">
                            • {item.grup.nama}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-600">
                        {item.detail
                          .map(
                            (d) =>
                              `${d.kategori.nama} (${formatAngka(d.jumlah)} ${d.kategori.satuan})`,
                          )
                          .join(', ')}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-left sm:text-right">
                        <p className="text-sm font-bold text-emerald-700">
                          +{formatAngka(item.totalPoin)} Poin
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatTanggal(item.createdAt)}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-slate-400">
                        Detail →
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Penukaran Poin */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Penukaran Poin
                </h2>
                <p className="text-xs text-slate-500">
                  Status penukaran merchandise yang kamu ajukan
                </p>
              </div>
              <Link
                to="/warga/tukar"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Tukar poin →
              </Link>
            </div>

            {dashboard.penukaranTerbaru.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-10 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  Belum ada penukaran
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Kumpulkan poin dari setoran, lalu tukarkan dengan merchandise.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {dashboard.penukaranTerbaru.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          Penukaran #{item.id}
                        </span>
                        <PenukaranBadge status={item.status} />
                      </div>
                      <p className="truncate text-xs text-slate-600">
                        {item.detail
                          .map((d) => `${d.merchandise.nama} × ${d.jumlah}`)
                          .join(', ')}
                      </p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-sm font-bold text-rose-600">
                        −{formatAngka(item.totalPoin)} Poin
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatTanggal(item.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}

const PENUKARAN_BADGE: Record<
  StatusPenukaran,
  { label: string; className: string }
> = {
  DIAJUKAN: {
    label: 'Diajukan',
    className: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  DIPROSES: {
    label: 'Diproses',
    className: 'bg-sky-50 text-sky-700 ring-sky-200',
  },
  SELESAI: {
    label: 'Selesai',
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  DITOLAK: {
    label: 'Ditolak',
    className: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
}

function PenukaranBadge({ status }: { status: StatusPenukaran }) {
  const cfg = PENUKARAN_BADGE[status]
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${cfg.className}`}
    >
      {cfg.label}
    </span>
  )
}
