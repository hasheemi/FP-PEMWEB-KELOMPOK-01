import { useState } from 'react'
import type { FormEvent } from 'react'
import { ApiRequestError, wargaApi } from '../../api/client'
import type { GrupItem } from '../../types/warga'
import { AlertBanner } from '../auth/FormField'

interface JoinGrupCardProps {
  onJoined: (grup: GrupItem) => void
  compact?: boolean
}

export function JoinGrupCard({ onJoined, compact = false }: JoinGrupCardProps) {
  const [kode, setKode] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    const trimmed = kode.trim().toUpperCase()
    if (trimmed.length < 4) {
      setError('Masukkan kode undangan grup (minimal 4 karakter, contoh: BSRT05).')
      return
    }

    setIsSubmitting(true)
    try {
      const joinedGrup = await wargaApi.joinGrup(trimmed)
      setKode('')
      setSuccess(`Berhasil bergabung ke grup "${joinedGrup.nama}"!`)
      onJoined(joinedGrup)
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message)
      } else if (err instanceof Error) {
        setError(err.message)
      } else {
        setError('Gagal bergabung ke grup. Coba lagi.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white shadow-xs ${
        compact ? 'p-4' : 'p-5'
      }`}
    >
      <div className="mb-3">
        <h3 className="text-sm font-bold text-slate-900">
          Gabung Grup Bank Sampah
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Masukkan kode undangan 6 karakter dari Pembina RT/Desa.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {error && <AlertBanner variant="error" message={error} />}
        {success && <AlertBanner variant="success" message={success} />}

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={kode}
            onChange={(e) => setKode(e.target.value.toUpperCase())}
            maxLength={12}
            placeholder="Contoh: BSRT05"
            aria-label="Kode undangan grup"
            className="w-full flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold tracking-wider text-slate-900 uppercase placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isSubmitting && (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            )}
            {isSubmitting ? 'Memproses...' : 'Gabung Grup'}
          </button>
        </div>
      </form>
    </div>
  )
}
