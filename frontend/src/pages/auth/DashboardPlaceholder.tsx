import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import type { Role } from '../../types/auth'

interface DashboardPlaceholderProps {
  role: Role
}

export function DashboardPlaceholder({ role }: DashboardPlaceholderProps) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const isPembina = role === 'PEMBINA'

  const handleLogout = () => {
    logout()
    navigate(isPembina ? '/login/pembina' : '/login/warga', { replace: true })
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl text-white ${
                isPembina ? 'bg-teal-700' : 'bg-emerald-600'
              }`}
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5" />
                <path d="M11 19h8.2a1.8 1.8 0 0 0 1.55-.89 1.78 1.78 0 0 0 0-1.79l-1.22-2.11" />
                <path d="m14 16-3 3 3 3" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                Bank Sampah Digital
              </p>
              <p className="text-xs text-slate-500">
                {isPembina ? 'Dashboard Pembina' : 'Dashboard Warga'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
          >
            Keluar
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
              isPembina
                ? 'bg-teal-50 text-teal-700 ring-1 ring-teal-200'
                : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
            }`}
          >
            Login Berhasil • Role: {user?.role ?? role}
          </span>

          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            Selamat datang, {user?.nama ?? 'Pengguna'}!
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Halaman ini adalah placeholder sementara di branch{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
              auth
            </code>{' '}
            dan akan digantikan oleh halaman dashboard dari branch{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
              {isPembina ? 'dashboard-pembina' : 'dashboard-warga'}
            </code>
            .
          </p>

          <dl className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium text-slate-500">Email</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-800">
                {user?.email ?? '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Nomor HP</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-800">
                {user?.noHp || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Saldo Poin</dt>
              <dd className="mt-0.5 text-sm font-semibold text-emerald-700">
                {user?.poin ?? 0} Poin
              </dd>
            </div>
          </dl>
          {isPembina && (
            <Link
              to="/pembina/merchandise"
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
            >
              Kelola Merchandise
            </Link>
          )}
        </div>
      </main>
    </div>
  )
}
