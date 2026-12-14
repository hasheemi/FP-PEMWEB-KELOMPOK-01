import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { wargaApi } from '../../api/client'
import { Empty } from '../../components/common/Empty'
import { ErrorState } from '../../components/common/ErrorState'
import { Loading } from '../../components/common/Loading'
import { Pagination } from '../../components/common/Pagination'
import { StatusBadge } from '../../components/common/StatusBadge'
import type { PenukaranItem } from '../../types/pembina'
import { formatAngka, formatTanggal } from '../../utils/format'

type Tab = 'dimiliki' | 'semua'

const TABS: { key: Tab; label: string; hint: string }[] = [
  { key: 'dimiliki', label: 'Barang Saya', hint: 'Sudah disetujui pembina' },
  { key: 'semua', label: 'Semua Pengajuan', hint: 'Termasuk yang belum diproses' },
]

// Penukaran dianggap "dimiliki" setelah pembina menyetujui (DIPROSES / SELESAI)
const STATUS_DIMILIKI = 'DIPROSES,SELESAI'

export function BarangSayaPage() {
  const [tab, setTab] = useState<Tab>('dimiliki')
  const [rows, setRows] = useState<PenukaranItem[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    (signal?: AbortSignal) => {
      return wargaApi
        .getPenukaran(
          {
            status: tab === 'dimiliki' ? STATUS_DIMILIKI : undefined,
            page,
            limit: 8,
          },
          signal,
        )
        .then((result) => {
          setRows(result.data)
          setTotalPages(result.meta.totalPages)
          setTotal(result.meta.total)
          setError(null)
        })
        .catch((caught: unknown) => {
          if (caught instanceof DOMException && caught.name === 'AbortError') return
          setError(caught instanceof Error ? caught.message : 'Gagal memuat barang.')
        })
        .finally(() => {
          if (!signal?.aborted) setIsLoading(false)
        })
    },
    [tab, page],
  )

  useEffect(() => {
    const controller = new AbortController()
    setIsLoading(true)
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const changeTab = (next: Tab) => {
    if (next === tab) return
    setTab(next)
    setPage(1)
  }

  // Ratakan item merchandise dari semua penukaran pada halaman ini
  const items = rows.flatMap((penukaran) =>
    penukaran.detail.map((detail) => ({
      key: `${penukaran.id}-${detail.id}`,
      penukaranId: penukaran.id,
      status: penukaran.status,
      createdAt: penukaran.createdAt,
      merchandise: detail.merchandise,
      jumlah: detail.jumlah,
      poin: detail.poin,
    })),
  )

  const totalUnit = items.reduce((sum, item) => sum + item.jumlah, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Barang Saya
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Merchandise yang penukarannya sudah disetujui pembina.
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50 px-5 py-3">
          <p className="text-[11px] font-semibold text-emerald-700">
            {tab === 'dimiliki' ? 'Barang dimiliki' : 'Total pengajuan'}
          </p>
          <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-emerald-800">
            {formatAngka(tab === 'dimiliki' ? totalUnit : total)}{' '}
            <span className="text-xs font-semibold text-emerald-700">
              {tab === 'dimiliki' ? 'item' : 'penukaran'}
            </span>
          </p>
        </div>
      </div>

      {/* Tab */}
      <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => changeTab(item.key)}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              tab === item.key
                ? 'bg-white text-emerald-700 shadow-xs ring-1 ring-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
            <span className="ml-1.5 hidden font-normal text-slate-400 sm:inline">
              · {item.hint}
            </span>
          </button>
        ))}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => { setIsLoading(true); void load() }} />
      ) : isLoading ? (
        <Loading label="Memuat barang..." />
      ) : items.length === 0 ? (
        <Empty
          title={
            tab === 'dimiliki'
              ? 'Belum ada barang yang dimiliki'
              : 'Belum ada pengajuan penukaran'
          }
          description={
            tab === 'dimiliki'
              ? 'Barang akan muncul di sini setelah pembina menyetujui penukaranmu.'
              : 'Tukarkan poinmu dengan merchandise pada halaman Tukar Poin.'
          }
          action={
            <Link
              to="/warga/tukar"
              className="inline-flex items-center rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              Tukar Poin
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <article
              key={item.key}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-emerald-200 hover:shadow-xs"
            >
              <div className="flex h-36 items-center justify-center bg-gradient-to-br from-emerald-50 to-teal-50">
                {item.merchandise.gambarUrl ? (
                  <img
                    src={item.merchandise.gambarUrl}
                    alt={item.merchandise.nama}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-xs"
                    aria-hidden="true"
                  >
                    <svg
                      className="h-7 w-7"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 7h18M5 7l1 13h12l1-13M9 7V4h6v3M10 11v5m4-5v5" />
                    </svg>
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="line-clamp-2 text-sm font-bold text-slate-900">
                    {item.merchandise.nama}
                  </h3>
                  <StatusBadge status={item.status} />
                </div>

                <dl className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                    <dt className="text-slate-500">Jumlah</dt>
                    <dd className="font-bold text-slate-800">
                      {formatAngka(item.jumlah)} item
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                    <dt className="text-slate-500">Poin dipakai</dt>
                    <dd className="font-bold text-emerald-700">
                      {formatAngka(item.poin)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400">
                  <span>Penukaran #{item.penukaranId}</span>
                  <span>{formatTanggal(item.createdAt)}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {!error && !isLoading && <Pagination page={page} totalPages={totalPages} onPageChange={(next) => { setIsLoading(true); setPage(next) }} />}
    </div>
  )
}
