import { useState } from 'react'
import type { FormEvent } from 'react'
import { AlertBanner } from '../auth/FormField'
import { Modal } from './Modal'

interface TolakSetoranModalProps {
  open: boolean
  setoranId: number | null
  wargaNama?: string
  isSubmitting: boolean
  errorMessage?: string | null
  onClose: () => void
  onSubmit: (alasan: string) => void | Promise<void>
}

const PRESET_ALASAN = [
  'Foto bukti sampah tidak jelas / buram',
  'Berat atau jumlah tidak sesuai dengan kondisi fisik',
  'Sampah belum dipilah sesuai kategori',
]

export function TolakSetoranModal({
  open,
  setoranId,
  wargaNama,
  isSubmitting,
  errorMessage,
  onClose,
  onSubmit,
}: TolakSetoranModalProps) {
  const [alasan, setAlasan] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  const handleClose = () => {
    if (isSubmitting) return
    setAlasan('')
    setLocalError(null)
    onClose()
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = alasan.trim()
    if (trimmed.length < 3) {
      setLocalError('Alasan penolakan minimal 3 karakter.')
      return
    }
    if (trimmed.length > 255) {
      setLocalError('Alasan penolakan maksimal 255 karakter.')
      return
    }
    setLocalError(null)
    void onSubmit(trimmed)
  }

  return (
    <Modal
      open={open}
      title={setoranId ? `Tolak Setoran #${setoranId}` : 'Tolak Setoran'}
      subtitle={
        wargaNama
          ? `Setoran dari ${wargaNama} — stok & poin warga tidak akan diubah.`
          : 'Berikan alasan yang jelas agar warga dapat mengajukan ulang.'
      }
      onClose={handleClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {(errorMessage || localError) && (
          <AlertBanner
            variant="error"
            message={localError || errorMessage || ''}
          />
        )}

        <div className="space-y-2">
          <label
            htmlFor="alasan-tolak-input"
            className="block text-sm font-semibold text-slate-700"
          >
            Alasan Penolakan <span className="text-rose-500">*</span>
          </label>
          <textarea
            id="alasan-tolak-input"
            rows={3}
            value={alasan}
            onChange={(e) => {
              setAlasan(e.target.value)
              if (localError) setLocalError(null)
            }}
            placeholder="Contoh: Foto sampah kurang jelas, mohon unggah ulang dengan pencahayaan lebih baik."
            maxLength={255}
            disabled={isSubmitting}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-200 disabled:bg-slate-50"
          />
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Minimal 3 karakter, maksimal 255 karakter.</span>
            <span>{alasan.trim().length}/255</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-500">
            Pilihan cepat alasan:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PRESET_ALASAN.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setAlasan(preset)
                  setLocalError(null)
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-60"
          >
            {isSubmitting ? 'Memproses...' : 'Konfirmasi Tolak'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
