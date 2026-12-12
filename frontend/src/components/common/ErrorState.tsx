interface ErrorStateProps {
  message: string
  onRetry?: () => void
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-4 text-sm text-rose-800" role="alert">
      <p className="font-semibold">Data gagal dimuat</p>
      <p className="mt-1 text-xs leading-5">{message}</p>
      {onRetry && <button type="button" onClick={onRetry} className="mt-3 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-100">Coba lagi</button>}
    </div>
  )
}
