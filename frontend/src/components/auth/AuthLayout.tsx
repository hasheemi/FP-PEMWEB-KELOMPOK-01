import type { ReactNode } from 'react'
import { BrandMark } from '../Brand'
import type { Role } from '../../types/auth'

interface AuthLayoutProps {
  mode: 'login' | 'register'
  role: Role
  onRoleChange: (role: Role) => void
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}

const ROLE_BADGE: Record<Role, string> = {
  WARGA: 'Portal Warga',
  PEMBINA: 'Portal Pembina',
}

export function AuthLayout({
  mode,
  role,
  onRoleChange,
  title,
  subtitle,
  children,
  footer,
}: AuthLayoutProps) {
  const isPembina = role === 'PEMBINA'

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-12">
      {/* Panel Branding Kiri (Desktop) */}
      <aside
        className={`relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:col-span-5 lg:flex xl:p-12 ${
          isPembina
            ? 'bg-gradient-to-br from-teal-900 via-emerald-800 to-emerald-700'
            : 'bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-600'
        }`}
      >
        {/* Pattern dekoratif */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full text-white opacity-[0.07]"
        >
          <defs>
            <pattern
              id="auth-dots"
              width="28"
              height="28"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1.5" cy="1.5" r="1.5" fill="currentColor" />
            </pattern>
            <pattern
              id="auth-grid"
              width="72"
              height="72"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M72 0H0V72"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#auth-grid)" />
          <rect width="100%" height="100%" fill="url(#auth-dots)" />
        </svg>
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-emerald-300/15 blur-3xl" />

        {/* Logo */}
        <div className="relative z-10">
          <BrandMark size={40} variant="light" showTagline />
        </div>

        {/* Tagline */}
        <div className="relative z-10 my-10 space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-emerald-50 ring-1 ring-white/25">
            <span className="h-2 w-2 rounded-full bg-emerald-300" />
            {ROLE_BADGE[role]}
          </span>

          <p className="text-3xl leading-tight font-extrabold tracking-tight xl:text-4xl">
            Pilah Sampahnya,
            <br />
            <span className="text-emerald-200">Resik Kampungnya.</span>
          </p>
        </div>

        <p className="relative z-10 text-xs text-emerald-100/75">
          &copy; {new Date().getFullYear()} WasteResik
        </p>
      </aside>

      {/* Panel Form Kanan */}
      <main className="relative flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-6 lg:col-span-7 lg:px-12">
        {/* Pattern halus untuk mobile/tablet */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full text-emerald-900 opacity-[0.04] lg:hidden"
        >
          <defs>
            <pattern
              id="auth-dots-mobile"
              width="22"
              height="22"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="1.2" cy="1.2" r="1.2" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#auth-dots-mobile)" />
        </svg>

        <div className="relative w-full max-w-md">
          {/* Logo Mobile */}
          <div className="mb-6 flex justify-center lg:hidden">
            <BrandMark size={36} />
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            {/* Switcher Role */}
            <div className="mb-6">
              <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                {mode === 'login' ? 'Pilih Jenis Akun' : 'Daftar Sebagai'}
              </p>
              <div
                role="tablist"
                aria-label="Pilih peran akun"
                className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={role === 'WARGA'}
                  onClick={() => onRoleChange('WARGA')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    role === 'WARGA'
                      ? 'bg-white text-emerald-700 shadow-xs ring-1 ring-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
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
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  Warga
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={role === 'PEMBINA'}
                  onClick={() => onRoleChange('PEMBINA')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    role === 'PEMBINA'
                      ? 'bg-white text-teal-700 shadow-xs ring-1 ring-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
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
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  Pembina
                </button>
              </div>
            </div>

            {/* Judul Form */}
            <div className="mb-6 space-y-1">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">{title}</h1>
              <p className="text-sm text-slate-500">{subtitle}</p>
            </div>

            {children}

            <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
              {footer}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
