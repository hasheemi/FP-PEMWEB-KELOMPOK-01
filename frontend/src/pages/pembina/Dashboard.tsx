import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiRequestError, pembinaApi } from '../../api/client'
import { AlertBanner } from '../../components/auth/FormField'
import { StatusBadge } from '../../components/warga/StatusBadge'
import { useAuth } from '../../hooks/useAuth'
import type { DashboardPembinaData } from '../../types/pembina'
import type { GrupItem, SetoranItem, StatusSetoran } from '../../types/warga'
import {
  formatAngka,
  formatBulanSingkat,
  formatTanggal,
} from '../../utils/format'

const STATUS_LIST: { key: StatusSetoran; label: string; accent: string }[] = [
  {
    key: 'DIAJUKAN',
    label: 'Diajukan',
    accent: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  {
    key: 'DISETUJUI',
    label: 'Disetujui',
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  {
    key: 'SELESAI',
    label: 'Selesai',
    accent: 'text-teal-700 bg-teal-50 border-teal-200',
  },
  {
    key: 'DITOLAK',
    label: 'Ditolak',
    accent: 'text-rose-700 bg-rose-50 border-rose-200',
  },
  {
    key: 'DIBATALKAN',
    label: 'Dibatalkan',
    accent: 'text-slate-700 bg-slate-100 border-slate-200',
  },
]

export function PembinaDashboardPage() {
  const { user } = useAuth()

  const [selectedGrupId, setSelectedGrupId] = useState('')
  const [grupList, setGrupList] = useState<GrupItem[]>([])
  const [dashboard, setDashboard] = useState<DashboardPembinaData | null>(null)
  const [antreanSetoran, setAntreanSetoran] = useState<SetoranItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [chartMetric, setChartMetric] = useState<'jumlahSetoran' | 'totalPoin'>(
    'jumlahSetoran',
  )

  const loadDashboard = useCallback(
    (grupIdFilter: string, signal?: AbortSignal) => {
      return Promise.all([
        pembinaApi.getDashboard(grupIdFilter || undefined, signal),
        pembinaApi.getGrup(signal),
        pembinaApi.getSetoranList(
          {
            status: 'DIAJUKAN',
            grupId: grupIdFilter || undefined,
            sortBy: 'createdAt',
            sortOrder: 'desc',
            page: 1,
            limit: 5,
          },
          signal,
        ),
      ])
        .then(([dashData, grups, pendingRes]) => {
          setDashboard(dashData)
          setGrupList(grups)
          setAntreanSetoran(pendingRes.data)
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
            setError('Gagal memuat data dashboard pembina.')
          }
        })
        .finally(() => {
          if (!signal?.aborted) {
            setIsLoading(false)
            setIsRefreshing(false)
          }
        })
    },
    [],
  )

  // Fetch awal + auto-refresh setiap 20 detik sesuai PRD (FR-D3)
  useEffect(() => {
    const controller = new AbortController()
    void loadDashboard(selectedGrupId, controller.signal)

    const timer = window.setInterval(() => {
      void loadDashboard(selectedGrupId)
    }, 20000)

    return () => {
      controller.abort()
      window.clearInterval(timer)
    }
  }, [loadDashboard, selectedGrupId])

  const handleManualRefresh = () => {
    setIsRefreshing(true)
    void loadDashboard(selectedGrupId)
  }

  const handleGrupFilterChange = (nextGrupId: string) => {
    setIsLoading(true)
    setSelectedGrupId(nextGrupId)
  }

  const maxChartValue = dashboard
    ? Math.max(
        1,
        ...dashboard.grafik.map((item) =>
          chartMetric === 'jumlahSetoran' ? item.jumlahSetoran : item.totalPoin,
        ),
      )
    : 1

  const maxStokValue =
    dashboard && dashboard.stokPerKategori.length > 0
      ? Math.max(1, ...dashboard.stokPerKategori.map((s) => s.jumlah))
      : 1

  const totalKgStok = dashboard
    ? dashboard.stokPerKategori
        .filter((s) => s.satuan === 'KG')
        .reduce((sum, s) => sum + s.jumlah, 0)
    : 0

  const totalPcsStok = dashboard
    ? dashboard.stokPerKategori
        .filter((s) => s.satuan === 'PCS')
        .reduce((sum, s) => sum + s.jumlah, 0)
    : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Halo, {user?.nama ?? 'Pembina'}!
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Pantau statistik grup, stok sampah terkumpul, dan antrean verifikasi
            setoran secara real-time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {grupList.length > 0 && (
            <select
              value={selectedGrupId}
              onChange={(e) => handleGrupFilterChange(e.target.value)}
              aria-label="Filter statistik berdasarkan grup"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-200"
            >
              <option value="">Semua Grup ({grupList.length})</option>
              {grupList.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-teal-300 hover:text-teal-700 disabled:opacity-60"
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
            to="/pembina/verifikasi?status=DIAJUKAN"
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800"
          >
            Cek Setoran Masuk
          </Link>
        </div>
      </div>

      {/* Info auto-refresh */}
      {lastUpdated && (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="h-2 w-2 rounded-full bg-teal-600" />
          <span>
            Auto-refresh aktif (tiap 20 detik) • Terakhir diperbarui{' '}
            {lastUpdated.toLocaleTimeString('id-ID')}
          </span>
        </div>
      )}

      {/* Callout jika belum punya grup */}
      {!isLoading && grupList.length === 0 && !error && (
        <div className="flex flex-col gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-teal-900">
              Belum ada grup bank sampah yang dibuat
            </p>
            <p className="mt-0.5 text-xs text-teal-800/80">
              Buat grup bank sampah terlebih dahulu untuk mendapatkan kode
              undangan agar warga dapat bergabung dan mulai menyetor.
            </p>
          </div>
          <Link
            to="/pembina/grup"
            className="inline-flex shrink-0 items-center justify-center rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-800"
          >
            + Buat Grup Sekarang
          </Link>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="space-y-2">
          <AlertBanner variant="error" message={error} />
          <button
            type="button"
            onClick={handleManualRefresh}
            className="text-xs font-semibold text-teal-700 underline underline-offset-2"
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
            <Link
              to="/pembina/verifikasi?status=DIAJUKAN"
              className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-700 to-emerald-700 p-5 text-white shadow-xs transition hover:brightness-105"
            >
              <p className="text-xs font-semibold tracking-wide text-teal-100 uppercase">
                Perlu Verifikasi
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight">
                {formatAngka(dashboard.perStatus.DIAJUKAN ?? 0)}
              </p>
              <p className="mt-1 text-xs text-teal-100/90">
                Setoran berstatus DIAJUKAN →
              </p>
            </Link>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Total Anggota
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                {formatAngka(dashboard.totalAnggota)}{' '}
                <span className="text-base font-semibold text-slate-500">
                  warga
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Dari {formatAngka(dashboard.grup.length)} grup terkelola
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Total Setoran
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                {formatAngka(dashboard.totalSetoran)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Seluruh pengajuan setoran masuk
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Stok Terkumpul
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight text-teal-700">
                {formatAngka(totalKgStok)}{' '}
                <span className="text-base font-semibold text-slate-500">
                  kg
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {totalPcsStok > 0
                  ? `+ ${formatAngka(totalPcsStok)} pcs • `
                  : ''}
                {dashboard.stokPerKategori.length} kategori tercatat
              </p>
            </div>
          </div>

          {/* Ringkasan Setoran per Status */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Jumlah Setoran per Status
              </h2>
              <span className="text-xs text-slate-400">
                Klik status untuk membuka daftar setoran
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {STATUS_LIST.map((item) => {
                const params = new URLSearchParams({ status: item.key })
                if (selectedGrupId) params.set('grupId', selectedGrupId)
                return (
                  <Link
                    key={item.key}
                    to={`/pembina/verifikasi?${params.toString()}`}
                    className={`rounded-xl border px-3.5 py-3 transition hover:shadow-xs ${item.accent}`}
                  >
                    <p className="text-xs font-semibold">{item.label}</p>
                    <p className="mt-1 text-2xl font-extrabold">
                      {formatAngka(dashboard.perStatus[item.key] ?? 0)}
                    </p>
                  </Link>
                )
              })}
            </div>
          </section>

          {/* Grid Grafik Tren 6 Bulan + Stok per Kategori */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Grafik Tren 6 Bulan */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Grafik Tren Setoran 6 Bulan Terakhir
                  </h2>
                  <p className="text-xs text-slate-500">
                    Rekap aktivitas setoran warga pada grup Anda
                  </p>
                </div>

                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setChartMetric('jumlahSetoran')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      chartMetric === 'jumlahSetoran'
                        ? 'bg-white text-teal-700 shadow-2xs'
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
                        ? 'bg-white text-teal-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Total Poin
                  </button>
                </div>
              </div>

              <div className="grid h-52 grid-cols-6 items-end gap-3 pt-4">
                {dashboard.grafik.map((item) => {
                  const value =
                    chartMetric === 'jumlahSetoran'
                      ? item.jumlahSetoran
                      : item.totalPoin
                  const heightPct =
                    value > 0
                      ? Math.max(12, Math.round((value / maxChartValue) * 100))
                      : 4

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
                              ? 'bg-gradient-to-t from-teal-700 to-teal-400'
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

            {/* Stok Sampah per Kategori */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Stok Sampah per Kategori
                  </h2>
                  <p className="text-xs text-slate-500">
                    Akumulasi otomatis dari setoran yang di-ACC
                  </p>
                </div>
                <Link
                  to="/pembina/kategori"
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  Kelola →
                </Link>
              </div>

              {dashboard.stokPerKategori.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
                  <p className="text-xs font-semibold text-slate-600">
                    Belum ada stok tercatat
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Stok per kategori akan bertambah otomatis setelah Anda
                    menyetujui (ACC) setoran warga.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {dashboard.stokPerKategori.map((stok) => {
                    const widthPct = Math.max(
                      8,
                      Math.round((stok.jumlah / maxStokValue) * 100),
                    )
                    return (
                      <li key={stok.kategoriId} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-800">
                            {stok.nama}
                          </span>
                          <span className="font-bold text-teal-700">
                            {formatAngka(stok.jumlah)} {stok.satuan}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full rounded-full bg-gradient-to-r from-teal-600 to-emerald-500"
                          />
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Antrean Verifikasi Setoran Terbaru */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Antrean Verifikasi Terbaru
                </h2>
                <p className="text-xs text-slate-500">
                  Setoran berstatus DIAJUKAN yang menunggu keputusan Pembina
                </p>
              </div>
              <Link
                to="/pembina/verifikasi?status=DIAJUKAN"
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Lihat semua →
              </Link>
            </div>

            {antreanSetoran.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-9 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  Tidak ada antrean setoran saat ini
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Semua setoran masuk telah diverifikasi, atau belum ada warga
                  yang mengajukan setoran baru.
                </p>
                <Link
                  to="/pembina/verifikasi"
                  className="mt-4 inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:text-teal-700"
                >
                  Lihat Riwayat Setoran
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {antreanSetoran.map((item) => (
                  <Link
                    key={item.id}
                    to={`/pembina/setoran/${item.id}`}
                    className="flex flex-col gap-2 py-3.5 transition hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between sm:rounded-xl sm:px-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          Setoran #{item.id}
                        </span>
                        <StatusBadge status={item.status} />
                        {item.user?.nama && (
                          <span className="text-xs font-semibold text-slate-700">
                            • {item.user.nama}
                          </span>
                        )}
                        {item.grup?.nama && (
                          <span className="text-xs text-slate-500">
                            ({item.grup.nama})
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
                        <p className="text-sm font-bold text-teal-700">
                          +{formatAngka(item.totalPoin)} Poin
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {formatTanggal(item.createdAt)}
                        </p>
                      </div>
                      <span className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700">
                        Periksa →
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  )
}
