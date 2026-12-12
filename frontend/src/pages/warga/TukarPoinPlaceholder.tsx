import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { formatAngka } from '../../utils/format'

export function TukarPoinPlaceholder() {
  const { user } = useAuth()

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-xs">
      <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
        Saldo Aktif: {formatAngka(user?.poin ?? 0)} Poin
      </span>
      <h1 className="mt-4 text-xl font-bold text-slate-900">
        Tukar Poin Merchandise
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        Halaman penukaran poin ini adalah placeholder sementara dari branch{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700">
          warga
        </code>{' '}
        dan akan diisi oleh anggota tim yang mengerjakan modul Merchandise &amp;
        Penukaran (Peran D).
      </p>
      <Link
        to="/warga/dashboard"
        className="mt-6 inline-flex items-center rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
      >
        Kembali ke Dashboard
      </Link>
    </div>
  )
}
