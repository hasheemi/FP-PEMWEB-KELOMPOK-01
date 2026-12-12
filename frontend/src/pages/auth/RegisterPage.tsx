import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiRequestError } from '../../api/client'
import { AuthLayout } from '../../components/auth/AuthLayout'
import { AlertBanner, FormField } from '../../components/auth/FormField'
import { useAuth } from '../../hooks/useAuth'
import { getDashboardPathByRole } from '../../types/auth'
import type { RegisterPayload, Role } from '../../types/auth'

interface RegisterPageProps {
  initialRole?: Role
}

export function RegisterPage({ initialRole = 'WARGA' }: RegisterPageProps) {
  const navigate = useNavigate()
  const { register, isAuthenticated, user } = useAuth()
  const role: Role = initialRole

  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [noHp, setNoHp] = useState('')
  const [namaBank, setNamaBank] = useState('')
  const [alamat, setAlamat] = useState('')
  const [password, setPassword] = useState('')
  const [konfirmasiPassword, setKonfirmasiPassword] = useState('')

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [apiError, setApiError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getDashboardPathByRole(user.role), { replace: true })
    }
  }, [isAuthenticated, user, navigate])

  const handleRoleChange = (nextRole: Role) => {
    setApiError(null)
    setFieldErrors({})
    navigate(nextRole === 'PEMBINA' ? '/register/pembina' : '/register/warga', {
      replace: true,
    })
  }

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }))
    }
  }

  const validate = (): boolean => {
    const errors: Record<string, string> = {}

    if (nama.trim().length < 2) {
      errors.nama = 'Nama lengkap minimal 2 karakter.'
    }

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      errors.email = 'Email wajib diisi.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Format email tidak valid.'
    }

    const cleanedPhone = noHp.replace(/[\s-]/g, '')
    if (!cleanedPhone) {
      errors.noHp = 'Nomor HP wajib diisi.'
    } else if (!/^(08|62|\+62)[0-9]{8,13}$/.test(cleanedPhone)) {
      errors.noHp = 'Masukkan nomor HP valid (contoh: 081234567890).'
    }

    if (role === 'PEMBINA' && namaBank.trim().length < 3) {
      errors.namaBank = 'Nama bank sampah / RT-RW minimal 3 karakter.'
    }

    if (password.length < 6) {
      errors.password = 'Password minimal 6 karakter.'
    }

    if (konfirmasiPassword !== password) {
      errors.konfirmasiPassword = 'Konfirmasi password tidak cocok.'
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setApiError(null)

    if (!validate()) return

    const payload: RegisterPayload = {
      nama: nama.trim(),
      email: email.trim().toLowerCase(),
      password,
      noHp: noHp.replace(/[\s-]/g, ''),
      role,
    }

    if (role === 'PEMBINA') {
      payload.namaBank = namaBank.trim()
      if (alamat.trim()) {
        payload.alamat = alamat.trim()
      }
    }

    setIsSubmitting(true)
    try {
      const res = await register(payload)

      if (res.token && res.user) {
        navigate(getDashboardPathByRole(res.user.role), { replace: true })
        return
      }

      navigate(role === 'PEMBINA' ? '/login/pembina' : '/login/warga', {
        replace: true,
        state: {
          successMessage:
            res.message ||
            `Pendaftaran akun ${role === 'PEMBINA' ? 'Pembina' : 'Warga'} berhasil! Silakan masuk.`,
          registeredEmail: payload.email,
        },
      })
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setApiError(error.message)
        if (error.fieldErrors) {
          setFieldErrors((prev) => ({ ...prev, ...error.fieldErrors }))
        }
      } else if (error instanceof Error) {
        setApiError(error.message)
      } else {
        setApiError('Pendaftaran gagal. Silakan coba lagi.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const isPembina = role === 'PEMBINA'

  return (
    <AuthLayout
      mode="register"
      role={role}
      onRoleChange={handleRoleChange}
      title={isPembina ? 'Daftar Akun Pembina' : 'Daftar Akun Warga'}
      subtitle={
        isPembina
          ? 'Buat akun pengelola untuk mendirikan grup bank sampah di RT/Desa.'
          : 'Buat akun untuk bergabung ke grup bank sampah dan mulai menyetor.'
      }
      footer={
        <>
          Sudah punya akun?{' '}
          <Link
            to={isPembina ? '/login/pembina' : '/login/warga'}
            className={`font-semibold underline-offset-2 hover:underline ${
              isPembina ? 'text-teal-700' : 'text-emerald-700'
            }`}
          >
            Masuk di sini
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {apiError && <AlertBanner variant="error" message={apiError} />}

        <FormField
          id="reg-nama"
          label={isPembina ? 'Nama Lengkap Pembina' : 'Nama Lengkap'}
          autoComplete="name"
          required
          placeholder={isPembina ? 'Contoh: Budi Santoso' : 'Contoh: Ani Wijaya'}
          value={nama}
          onChange={(e) => {
            setNama(e.target.value)
            clearFieldError('nama')
          }}
          error={fieldErrors.nama}
        />

        {isPembina && (
          <div className="space-y-4 rounded-xl border border-teal-100 bg-teal-50/50 p-3.5">
            <FormField
              id="reg-nama-bank"
              label="Nama Bank Sampah / RT-RW"
              required
              placeholder="Contoh: Bank Sampah RT 05 Melati"
              value={namaBank}
              onChange={(e) => {
                setNamaBank(e.target.value)
                clearFieldError('namaBank')
              }}
              error={fieldErrors.namaBank}
              helperText="Identitas bank sampah atau wilayah RT/RW yang dikelola."
            />

            <FormField
              id="reg-alamat"
              label="Alamat Bank Sampah (Opsional)"
              placeholder="Contoh: Jl. Melati No. 12, Sukolilo"
              value={alamat}
              onChange={(e) => setAlamat(e.target.value)}
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id="reg-email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            placeholder={isPembina ? 'pembina@bank.id' : 'warga@email.id'}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              clearFieldError('email')
            }}
            error={fieldErrors.email}
          />

          <FormField
            id="reg-nohp"
            label="Nomor HP"
            type="tel"
            autoComplete="tel"
            required
            placeholder="081234567890"
            value={noHp}
            onChange={(e) => {
              setNoHp(e.target.value)
              clearFieldError('noHp')
            }}
            error={fieldErrors.noHp}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id="reg-password"
            label="Password"
            type="password"
            autoComplete="new-password"
            required
            placeholder="Minimal 6 karakter"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              clearFieldError('password')
            }}
            error={fieldErrors.password}
          />

          <FormField
            id="reg-confirm-password"
            label="Konfirmasi Password"
            type="password"
            autoComplete="new-password"
            required
            placeholder="Ulangi password"
            value={konfirmasiPassword}
            onChange={(e) => {
              setKonfirmasiPassword(e.target.value)
              clearFieldError('konfirmasiPassword')
            }}
            error={fieldErrors.konfirmasiPassword}
          />
        </div>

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
            ? 'Mendaftarkan...'
            : isPembina
              ? 'Daftar sebagai Pembina'
              : 'Daftar sebagai Warga'}
        </button>
      </form>
    </AuthLayout>
  )
}
