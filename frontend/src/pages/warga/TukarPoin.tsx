import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiRequestError, merchandiseApi, penukaranApi } from '../../api/client'
import { Empty } from '../../components/common/Empty'
import { ErrorState } from '../../components/common/ErrorState'
import { Loading } from '../../components/common/Loading'
import { Pagination } from '../../components/common/Pagination'
import { useAuth } from '../../hooks/useAuth'
import type { MerchandiseItem } from '../../types/merchandise'
import { formatAngka } from '../../utils/format'

export function TukarPoinPage() {
  const { user, refreshUser } = useAuth()
  const [items, setItems] = useState<MerchandiseItem[]>([])
  const [catalogById, setCatalogById] = useState<Record<number, MerchandiseItem>>({})
  const [quantities, setQuantities] = useState<Record<number, number>>({})
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  const loadItems = useCallback((signal?: AbortSignal) => {
    return merchandiseApi.list({ search, isActive: 'true', page, limit: 8 }, signal)
      .then((result) => {
        setItems(result.data)
        setCatalogById((current) => ({
          ...current,
          ...Object.fromEntries(result.data.map((item) => [item.id, item])),
        }))
        setTotalPages(result.meta.totalPages)
        setError(null)
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === 'AbortError') return
        setError(caught instanceof Error ? caught.message : 'Gagal memuat merchandise.')
      })
      .finally(() => { if (!signal?.aborted) setIsLoading(false) })
  }, [page, search])

  useEffect(() => {
    const controller = new AbortController()
    void loadItems(controller.signal)
    return () => controller.abort()
  }, [loadItems])

  const selectedItems = useMemo(
    () => Object.keys(quantities)
      .map(Number)
      .map((id) => catalogById[id])
      .filter((item): item is MerchandiseItem => Boolean(item)),
    [catalogById, quantities],
  )

  const changeQuantity = (item: MerchandiseItem, quantity: number) => {
    if (quantity > 0 && !quantities[item.id] && Object.keys(quantities).length >= 20) {
      setNotice({ kind: 'error', text: 'Maksimal 20 jenis merchandise dalam satu pengajuan.' })
      return
    }
    setQuantities((current) => {
      const next = { ...current }
      if (quantity <= 0) delete next[item.id]
      else next[item.id] = Math.min(quantity, item.stok)
      return next
    })
    setNotice(null)
  }

  const submitExchange = async () => {
    if (selectedItems.length === 0) {
      setNotice({ kind: 'error', text: 'Pilih minimal satu merchandise untuk ditukar.' })
      return
    }
    setIsSubmitting(true)
    setNotice(null)
    try {
      const result = await penukaranApi.create({
        detail: selectedItems.map((item) => ({ merchandiseId: item.id, jumlah: quantities[item.id] })),
      })
      setNotice({ kind: 'success', text: `Penukaran #${result.id} berhasil diajukan. Saldo dan stok diperbarui oleh server.` })
      setQuantities({})
      await Promise.all([refreshUser(), loadItems()])
    } catch (caught) {
      const message = caught instanceof ApiRequestError || caught instanceof Error
        ? caught.message
        : 'Pengajuan penukaran gagal. Silakan coba lagi.'
      setNotice({ kind: 'error', text: message })
    } finally {
      setIsSubmitting(false)
    }
  }

  const noticeClass = notice?.kind === 'success'
    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
    : 'border-rose-200 bg-rose-50 text-rose-800'

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Tukar Poin</h1>
          <p className="mt-1 text-sm text-slate-500">Pilih hadiah dari katalog merchandise bank sampah.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            to="/warga/penukaran"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-bold text-emerald-700 shadow-xs transition hover:bg-emerald-50"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 7h18M5 7l1 13h12l1-13M9 7V4h6v3M10 11v5m4-5v5" />
            </svg>
            Barang Saya
          </Link>
          <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 px-5 py-3 text-white shadow-xs">
            <p className="text-[11px] font-semibold text-emerald-100">Saldo poin tersedia</p>
            <p className="mt-0.5 text-2xl font-extrabold tracking-tight">{formatAngka(user?.poin ?? 0)} <span className="text-xs font-semibold text-emerald-100">Poin</span></p>
          </div>
        </div>
      </div>

      {notice && <div role={notice.kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm font-medium ${noticeClass}`}>{notice.text}</div>}

      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-sm font-bold text-slate-900">Katalog Merchandise</h2><p className="mt-0.5 text-xs text-slate-500">Nilai poin dan stok ditampilkan sesuai data server.</p></div>
          <label className="relative block w-full sm:max-w-xs">
            <span className="sr-only">Cari merchandise</span>
            <svg className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
            <input value={search} onChange={(event) => { setIsLoading(true); setSearch(event.target.value); setPage(1) }} placeholder="Cari merchandise..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100" />
          </label>
        </div>

        {error ? <ErrorState message={error} onRetry={() => { setIsLoading(true); void loadItems() }} /> : isLoading ? <Loading label="Memuat katalog merchandise..." /> : items.length === 0 ? <Empty title="Merchandise belum tersedia" description={search ? 'Coba kata kunci pencarian lain.' : 'Belum ada hadiah aktif yang dapat ditukar.'} /> : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => {
              const quantity = quantities[item.id] ?? 0
              return (
                <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-emerald-200 hover:shadow-xs">
                  <div className="flex h-40 items-center justify-center bg-gradient-to-br from-emerald-50 to-teal-50">
                    {item.gambarUrl ? <img src={item.gambarUrl} alt={item.nama} className="h-full w-full object-cover" /> : <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-xs" aria-hidden="true"><svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h18M5 7l1 13h12l1-13M9 7V4h6v3M10 11v5m4-5v5" /></svg></div>}
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="min-h-11"><h3 className="line-clamp-2 text-sm font-bold text-slate-900">{item.nama}</h3><p className="mt-1 text-xs text-slate-500">Stok tersedia: <span className={item.stok > 0 ? 'font-semibold text-slate-700' : 'font-semibold text-rose-600'}>{formatAngka(item.stok)}</span></p></div>
                    <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                      <p className="text-sm font-extrabold text-emerald-700">{formatAngka(item.poinDibutuhkan)} <span className="text-[11px] font-semibold">Poin / item</span></p>
                      {item.stok > 0 ? <div className="flex items-center gap-2"><button type="button" aria-label={`Kurangi ${item.nama}`} onClick={() => changeQuantity(item, quantity - 1)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">−</button><span className="min-w-5 text-center text-sm font-bold text-slate-800">{quantity}</span><button type="button" aria-label={`Tambah ${item.nama}`} onClick={() => changeQuantity(item, quantity + 1)} disabled={quantity >= item.stok} className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">+</button></div> : <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">Stok habis</span>}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {!error && !isLoading && <Pagination page={page} totalPages={totalPages} onPageChange={(nextPage) => { setIsLoading(true); setPage(nextPage) }} />}
      </section>

      <section className="flex flex-col gap-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div><p className="text-sm font-bold text-slate-900">{selectedItems.length ? `${selectedItems.length} jenis merchandise dipilih` : 'Siap menukar poin?'}</p><p className="mt-1 text-xs text-slate-600">Server akan memvalidasi saldo poin dan stok terbaru saat pengajuan.</p></div>
        <button type="button" onClick={() => void submitExchange()} disabled={isSubmitting || selectedItems.length === 0} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">
          {isSubmitting && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          {isSubmitting ? 'Mengajukan...' : 'Ajukan Penukaran'}
        </button>
      </section>
    </div>
  )
}
