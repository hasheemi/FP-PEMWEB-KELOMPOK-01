import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiRequestError } from '../../api/client'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { AlertBanner, FormField } from '../../components/auth/FormField'
import { useAuth } from '../../hooks/useAuth'
import { getDashboardPathByRole } from '../../types/auth'
import type { Role } from '../../types/auth'

interface LoginPageProps {
  initialRole?: Role
}

interface LoginLocationState {
  successMessage?: string
  registeredEmail?: string
  from?: { pathname: string }
}

export function LoginPage({ initialRole = 'WARGA' }: LoginPageProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, isAuthenticated, user } = useAuth()

  const locationState = (location.state ?? null) as LoginLocationState | null
  const role: Role = initialRole

  const [email, setEmail] = useState(locationState?.registeredEmail ?? '')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(
    locationState?.successMessage ?? null,
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getDashboardPathByRole(user.role), { replace: true })
    }
  }, [isAuthenticated, user, navigate])

  const handleRoleChange = (nextRole: Role) => {
    setApiError(null)
    navigate(nextRole === 'PEMBINA' ? '/login/pembina' : '/login/warga', {
      replace: true,
      state: location.state,
    })
  }

  const validate = (): boolean => {
    const errors: Record<string, string> = {}
    const trimmedEmail = email.trim()

    if (!trimmedEmail) {
      errors.email = 'Email wajib diisi.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Format email tidak valid.'
    }

    if (!password) {
      errors.password = 'Password wajib diisi.'
    } else if (password.length < 6) {
      errors.password = 'Password minimal 6 karakter.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setApiError(null)
    setSuccessMessage(null)

    if (!validate()) return

    setIsSubmitting(true)
    try {
      const loggedInUser = await login({
        email: email.trim().toLowerCase(),
        password,
      })

      const fallbackPath = getDashboardPathByRole(loggedInUser.role)
      const requestedPath = locationState?.from?.pathname
      const canUseRequested =
        requestedPath &&
        ((loggedInUser.role === 'WARGA' && requestedPath.startsWith('/warga')) ||
          (loggedInUser.role === 'PEMBINA' && requestedPath.startsWith('/pembina')))

      navigate(canUseRequested ? requestedPath : fallbackPath, { replace: true })
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setApiError(error.message)
        if (error.fieldErrors) {
          setFieldErrors((prev) => ({ ...prev, ...error.fieldErrors }))
        }
      } else if (error instanceof Error) {
        setApiError(error.message)
      } else {
        setApiError('Gagal masuk. Silakan coba lagi.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const fillDemoAccount = () => {
    setEmail(role === 'PEMBINA' ? 'pembina@bank.id' : 'ani@warga.id')
    setPassword('password123')
    setFieldErrors({})
    setApiError(null)
  }

  const isPembina = role === 'PEMBINA'

  return (
    <AuthLayout
      mode="login"
      role={role}
      onRoleChange={handleRoleChange}
      title={isPembina ? 'Masuk Akun Pembina' : 'Masuk Akun Warga'}
      subtitle={
        isPembina
          ? 'Kelola grup bank sampah, kategori, dan verifikasi setoran warga.'
          : 'Pantau saldo poin, setor sampah, dan lihat histori setoranmu.'
      }
      footer={
        <>
          Belum punya akun {isPembina ? 'Pembina' : 'Warga'}?{' '}
          <Link
            to={isPembina ? '/register/pembina' : '/register/warga'}
            className={`font-semibold underline-offset-2 hover:underline ${
              isPembina ? 'text-teal-700' : 'text-emerald-700'
            }`}
          >
            Daftar sekarang
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {successMessage && (
          <AlertBanner variant="success" message={successMessage} />
        )}
        {apiError && <AlertBanner variant="error" message={apiError} />}

        <FormField
          id="login-email"
          label="Email"
          type="email"
          autoComplete="email"
          required
          placeholder={isPembina ? 'pembina@bank.id' : 'ani@warga.id'}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, email: '' }))
            }
          }}
          error={fieldErrors.email}
        />

        <FormField
          id="login-password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Masukkan password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value)
            if (fieldErrors.password) {
              setFieldErrors((prev) => ({ ...prev, password: '' }))
            }
          }}
          error={fieldErrors.password}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-65 ${
            isPembina
              ? 'bg-teal-700 hover:bg-teal-800 focus:ring-teal-500'
              : 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500'
          }`}
        >
          {isSubmitting && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          )}
          {isSubmitting
            ? 'Memproses...'
            : isPembina
              ? 'Masuk sebagai Pembina'
              : 'Masuk sebagai Warga'}
        </button>

        {/* Bantuan Akun Demo sesuai Seed PRD */}
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-600">
                Akun Demo ({isPembina ? 'Pembina' : 'Warga'})
              </p>
              <p className="text-[11px] text-slate-500">
                {isPembina ? 'pembina@bank.id' : 'ani@warga.id'} / password123
              </p>
            </div>
            <button
              type="button"
              onClick={fillDemoAccount}
              className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-emerald-400 hover:text-emerald-700"
            >
              Isi Otomatis
            </button>
          </div>
        </div>
      </form>
    </AuthLayout>
  )
}
