import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
      <div className="rounded-2xl border border-slate-200 bg-white px-8 py-10 shadow-xs">
        <p className="text-sm font-bold tracking-wider text-emerald-600 uppercase">
          404
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Halaman Tidak Ditemukan
        </h1>
        <p className="mt-2 max-w-sm text-sm text-slate-500">
          Alamat yang kamu tuju belum tersedia atau sudah dipindahkan.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  )
}
