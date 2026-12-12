import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiRequestError, merchandiseApi } from '../../api/client'
import { Empty } from '../../components/common/Empty'
import { ErrorState } from '../../components/common/ErrorState'
import { Loading } from '../../components/common/Loading'
import { Modal } from '../../components/common/Modal'
import { Pagination } from '../../components/common/Pagination'
import { StatusBadge } from '../../components/common/StatusBadge'
import { Table, type TableColumn } from '../../components/common/Table'
import type { MerchandiseItem, MerchandisePayload } from '../../types/merchandise'
import { formatAngka } from '../../utils/format'

const PAGE_SIZE = 10
interface MerchandiseFormState {
  nama: string
  poinDibutuhkan: string
  stok: string
  gambarUrl: string
  isActive: boolean
}

const EMPTY_FORM: MerchandiseFormState = { nama: '', poinDibutuhkan: '1', stok: '0', gambarUrl: '', isActive: true }

export function MerchandisePage() {
  const [items, setItems] = useState<MerchandiseItem[]>([])
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [formTarget, setFormTarget] = useState<MerchandiseItem | 'new' | null>(null)
  const [deactivateTarget, setDeactivateTarget] = useState<MerchandiseItem | null>(null)
  const [form, setForm] = useState<MerchandiseFormState>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [isSaving, setIsSaving] = useState(false)
  const [isDeactivating, setIsDeactivating] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  const loadItems = useCallback((signal?: AbortSignal) => {
    return merchandiseApi.list({ search, page, limit: PAGE_SIZE }, signal)
      .then((result) => {
        setItems(result.data)
        setTotalPages(result.meta.totalPages)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setLoadError(error instanceof Error ? error.message : 'Gagal memuat merchandise.')
      })
      .finally(() => { if (!signal?.aborted) setIsLoading(false) })
  }, [page, search])

  useEffect(() => {
    const controller = new AbortController()
    void loadItems(controller.signal)
    return () => controller.abort()
  }, [loadItems])

  const openCreate = () => {
    setForm(EMPTY_FORM)
    setFieldErrors({})
    setFormError(null)
    setFormTarget('new')
  }

  const openEdit = (item: MerchandiseItem) => {
    setForm({ nama: item.nama, poinDibutuhkan: String(item.poinDibutuhkan), stok: String(item.stok), gambarUrl: item.gambarUrl ?? '', isActive: item.isActive })
    setFieldErrors({})
    setFormError(null)
    setFormTarget(item)
  }

  const closeForm = () => {
    if (isSaving) return
    setFormTarget(null)
    setFormError(null)
    setFieldErrors({})
  }

  const updateField = (field: keyof MerchandiseFormState, value: string | boolean) => {
    setForm((current) => ({ ...current, [field]: value }))
    setFieldErrors((current) => ({ ...current, [field]: '' }))
  }

  const saveMerchandise = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const validation: Record<string, string> = {}
    if (form.nama.trim().length < 2) validation.nama = 'Nama minimal 2 karakter.'
    if (!form.poinDibutuhkan.trim() || !Number.isInteger(Number(form.poinDibutuhkan)) || Number(form.poinDibutuhkan) <= 0) validation.poinDibutuhkan = 'Poin harus bilangan bulat lebih dari 0.'
    if (!form.stok.trim() || !Number.isInteger(Number(form.stok)) || Number(form.stok) < 0) validation.stok = 'Stok harus bilangan bulat minimal 0.'
    if ((form.gambarUrl?.length ?? 0) > 255) validation.gambarUrl = 'URL gambar maksimal 255 karakter.'
    setFieldErrors(validation)
    if (Object.keys(validation).length) return

    setIsSaving(true)
    setFormError(null)
    const payload: MerchandisePayload = {
      nama: form.nama.trim(),
      poinDibutuhkan: Number(form.poinDibutuhkan),
      stok: Number(form.stok),
      gambarUrl: form.gambarUrl?.trim() || undefined,
      isActive: form.isActive,
    }
    try {
      if (formTarget === 'new') {
        await merchandiseApi.create(payload)
        setNotice({ kind: 'success', text: 'Merchandise berhasil ditambahkan.' })
        setPage(1)
      } else if (formTarget) {
        await merchandiseApi.update(formTarget.id, payload)
        setNotice({ kind: 'success', text: 'Perubahan merchandise berhasil disimpan.' })
      }
      setFormTarget(null)
      await loadItems()
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Gagal menyimpan merchandise.')
      if (error instanceof ApiRequestError && error.fieldErrors) setFieldErrors(error.fieldErrors)
    } finally {
      setIsSaving(false)
    }
  }

  const deactivateMerchandise = async () => {
    if (!deactivateTarget) return
    setIsDeactivating(true)
    try {
      await merchandiseApi.deactivate(deactivateTarget.id)
      setNotice({ kind: 'success', text: `${deactivateTarget.nama} berhasil dinonaktifkan.` })
      setDeactivateTarget(null)
      await loadItems()
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Gagal menonaktifkan merchandise.' })
      setDeactivateTarget(null)
    } finally {
      setIsDeactivating(false)
    }
  }

  const columns: TableColumn<MerchandiseItem>[] = [
    { key: 'merchandise', header: 'Merchandise', render: (item) => <div className="flex min-w-48 items-center gap-3"><div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-emerald-50 text-emerald-700">{item.gambarUrl ? <img src={item.gambarUrl} alt="" className="h-full w-full object-cover" /> : <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h18M5 7l1 13h12l1-13M9 7V4h6v3M10 11v5m4-5v5" /></svg>}</div><span className="font-bold text-slate-900">{item.nama}</span></div> },
    { key: 'poin', header: 'Harga Poin', render: (item) => <span className="font-bold text-emerald-700">{formatAngka(item.poinDibutuhkan)} poin</span> },
    { key: 'stok', header: 'Stok', render: (item) => <span className="font-semibold text-slate-700">{formatAngka(item.stok)}</span> },
    { key: 'status', header: 'Status', render: (item) => <StatusBadge status={item.isActive ? 'AKTIF' : 'NONAKTIF'} /> },
    { key: 'aksi', header: 'Aksi', className: 'text-right', render: (item) => <div className="flex justify-end gap-2"><button type="button" onClick={() => openEdit(item)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700">Edit</button>{item.isActive && <button type="button" onClick={() => setDeactivateTarget(item)} className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50">Nonaktifkan</button>}</div> },
  ]

  const buttonPrimary = 'inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50'
  const buttonSecondary = 'inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50'

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div><Link to="/pembina/dashboard" className="text-xs font-semibold text-emerald-700 hover:underline">← Dashboard Pembina</Link><h1 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900">Kelola Merchandise</h1></div>
          <button type="button" onClick={openCreate} className={buttonPrimary}>+ Tambah Merchandise</button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {notice && <div role={notice.kind === 'error' ? 'alert' : 'status'} className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${notice.kind === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}><span>{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="Tutup notifikasi" className="text-current opacity-60 hover:opacity-100">×</button></div>}

        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div><h2 className="text-sm font-bold text-slate-900">Daftar Merchandise</h2><p className="mt-0.5 text-xs text-slate-500">Atur hadiah yang dapat ditukar warga menggunakan poin.</p></div>
            <label className="relative block w-full sm:max-w-xs"><span className="sr-only">Cari merchandise</span><svg className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg><input value={search} onChange={(event) => { setIsLoading(true); setSearch(event.target.value); setPage(1) }} placeholder="Cari nama merchandise..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100" /></label>
          </div>
          {loadError ? <div className="p-4 sm:p-5"><ErrorState message={loadError} onRetry={() => { setIsLoading(true); void loadItems() }} /></div> : isLoading ? <div className="p-4 sm:p-5"><Loading label="Memuat merchandise..." /></div> : items.length === 0 ? <div className="p-4 sm:p-5"><Empty title="Belum ada merchandise" description={search ? 'Tidak ada hasil untuk pencarian ini.' : 'Tambahkan merchandise agar warga dapat menukarkan poin.'} action={!search && <button type="button" onClick={openCreate} className={buttonPrimary}>Tambah Merchandise</button>} /></div> : <Table columns={columns} rows={items} getRowKey={(item) => item.id} />}
          {!loadError && !isLoading && items.length > 0 && <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />}
        </section>
      </main>

      {formTarget && <Modal title={formTarget === 'new' ? 'Tambah Merchandise' : 'Edit Merchandise'} description="Informasi merchandise disimpan di katalog bank sampah." onClose={closeForm} footer={<><button type="button" onClick={closeForm} disabled={isSaving} className={buttonSecondary}>Batal</button><button type="submit" form="merchandise-form" disabled={isSaving} className={buttonPrimary}>{isSaving ? 'Menyimpan...' : 'Simpan Merchandise'}</button></>}>
        <form id="merchandise-form" onSubmit={(event) => void saveMerchandise(event)} className="space-y-4" noValidate>
          {formError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800">{formError}</div>}
          <Field label="Nama merchandise" error={fieldErrors.nama}><input autoFocus value={form.nama} onChange={(event) => updateField('nama', event.target.value)} maxLength={100} placeholder="Contoh: Tas daur ulang" className={inputClass(!!fieldErrors.nama)} /></Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><Field label="Harga poin" error={fieldErrors.poinDibutuhkan}><input type="number" min="1" step="1" value={form.poinDibutuhkan} onChange={(event) => updateField('poinDibutuhkan', event.target.value)} className={inputClass(!!fieldErrors.poinDibutuhkan)} /></Field><Field label="Stok" error={fieldErrors.stok}><input type="number" min="0" step="1" value={form.stok} onChange={(event) => updateField('stok', event.target.value)} className={inputClass(!!fieldErrors.stok)} /></Field></div>
          <Field label="URL gambar (opsional)" error={fieldErrors.gambarUrl}><input type="url" value={form.gambarUrl ?? ''} onChange={(event) => updateField('gambarUrl', event.target.value)} maxLength={255} placeholder="https://..." className={inputClass(!!fieldErrors.gambarUrl)} /><span className="mt-1 block text-[11px] text-slate-400">Maksimal 255 karakter.</span></Field>
          {formTarget !== 'new' && <label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" checked={form.isActive} onChange={(event) => updateField('isActive', event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" />Merchandise aktif dan tampil di katalog warga</label>}
        </form>
      </Modal>}

      {deactivateTarget && <Modal title="Nonaktifkan merchandise?" description="Merchandise nonaktif tidak akan tampil di katalog warga. Data dan histori penukaran tetap tersimpan." onClose={() => { if (!isDeactivating) setDeactivateTarget(null) }} footer={<><button type="button" onClick={() => setDeactivateTarget(null)} disabled={isDeactivating} className={buttonSecondary}>Batal</button><button type="button" onClick={() => void deactivateMerchandise()} disabled={isDeactivating} className="inline-flex items-center justify-center rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-rose-700 disabled:opacity-50">{isDeactivating ? 'Menonaktifkan...' : 'Ya, nonaktifkan'}</button></>}><div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-semibold text-slate-800">{deactivateTarget.nama}</div></Modal>}
    </div>
  )
}

const inputClass = (hasError: boolean) => `mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:ring-2 ${hasError ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-100' : 'border-slate-200 focus:border-emerald-400 focus:ring-emerald-100'}`

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return <label className="block text-xs font-semibold text-slate-700">{label}{children}{error && <span className="mt-1 block text-[11px] font-medium text-rose-600">{error}</span>}</label>
}
