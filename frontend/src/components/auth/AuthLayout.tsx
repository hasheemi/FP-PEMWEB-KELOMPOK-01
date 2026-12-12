import type { ReactNode } from 'react'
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

const ROLE_HIGHLIGHTS: Record<
  Role,
  { badge: string; headline: string; description: string; points: string[] }
> = {
  WARGA: {
    badge: 'Portal Warga',
    headline: 'Ubah Sampah Terpilah Menjadi Poin & Manfaat Nyata',
    description:
      'Catat setoran sampah RT/RW secara digital, pantau status verifikasi secara transparan, dan tukarkan poinmu dengan merchandise daur ulang.',
    points: [
      'Gabung grup bank sampah cukup dengan kode undangan 6 karakter',
      'Ajukan setoran sampah beserta foto & lihat histori poin otomatis',
      'Tukar saldo poin dengan merchandise ramah lingkungan',
    ],
  },
  PEMBINA: {
    badge: 'Portal Pembina RT / Desa',
    headline: 'Kelola Bank Sampah Lingkungan Lebih Rapi & Terukur',
    description:
      'Verifikasi setoran warga dengan aman, kelola kategori sampah dan stok gudang otomatis, serta pantau statistik terkumpul secara real-time.',
    points: [
      'Buat grup bank sampah & bagikan kode undangan ke warga',
      'Atur kategori sampah, nilai poin per satuan, dan verifikasi ACC/Tolak',
      'Pantau stok sampah per kategori dan kelola penukaran merchandise',
    ],
  },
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
  const info = ROLE_HIGHLIGHTS[role]
  const isPembina = role === 'PEMBINA'

  return (
    <div className="min-h-screen bg-slate-50 lg:grid lg:grid-cols-12">
      {/* Panel Branding Kiri (Desktop) */}
      <aside
        className={`relative hidden flex-col justify-between overflow-hidden p-10 text-white transition-colors duration-300 lg:col-span-5 lg:flex xl:p-12 ${
          isPembina
            ? 'bg-gradient-to-br from-teal-900 via-emerald-800 to-emerald-700'
            : 'bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-600'
        }`}
      >
        {/* Dekorasi latar lembut */}
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-emerald-300/15 blur-3xl" />

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-xs">
            <svg
              className="h-6 w-6 text-emerald-100"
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
              <path d="M8.293 13.596 7.196 9.5 3.1 10.598" />
              <path d="m9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.784 1.784 0 0 1 1.546.888l3.943 6.843" />
              <path d="m13.378 9.633 4.096 1.098 1.097-4.096" />
            </svg>
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-white">
              Bank Sampah Digital
            </p>
            <p className="text-xs text-emerald-100/85">
              Sistem Pengelolaan Sampah RT/RW &amp; Desa
            </p>
          </div>
        </div>

        {/* Konten Highlight sesuai Role */}
        <div className="relative z-10 my-10 space-y-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-emerald-50 ring-1 ring-white/25">
            <span className="h-2 w-2 rounded-full bg-emerald-300" />
            {info.badge}
          </span>

          <div className="space-y-3">
            <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-white">
              {info.headline}
            </h1>
            <p className="text-sm leading-relaxed text-emerald-50/90">
              {info.description}
            </p>
          </div>

          <ul className="space-y-3 pt-2">
            {info.points.map((point) => (
              <li
                key={point}
                className="flex items-start gap-3 text-sm text-emerald-50/95"
              >
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-400/25 text-emerald-100">
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer Minimalis */}
        <p className="relative z-10 text-xs text-emerald-100/75">
          &copy; 2026 Bank Sampah Digital • Lingkungan Bersih, Warga Berdaya
        </p>
      </aside>

      {/* Panel Form Kanan */}
      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-6 lg:col-span-7 lg:px-12">
        <div className="w-full max-w-md">
          {/* Header Logo Mobile */}
          <div className="mb-6 flex items-center justify-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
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
                <path d="M8.293 13.596 7.196 9.5 3.1 10.598" />
                <path d="m9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.784 1.784 0 0 1 1.546.888l3.943 6.843" />
                <path d="m13.378 9.633 4.096 1.098 1.097-4.096" />
              </svg>
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">
                Bank Sampah Digital
              </p>
              <p className="text-xs text-slate-500">RT / RW &amp; Desa</p>
            </div>
          </div>

          {/* Kartu Form */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
            {/* Switcher Role Warga / Pembina */}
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
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                {title}
              </h2>
              <p className="text-sm text-slate-500">{subtitle}</p>
            </div>

            {/* Isi Form */}
            {children}

            {/* Footer Link */}
            <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
              {footer}
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            Proyek Akhir Pemrograman Web • Bank Sampah Digital
          </p>
        </div>
      </main>
    </div>
  )
}
