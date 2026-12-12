interface LoadingProps {
  label?: string
  className?: string
}

export function Loading({ label = 'Memuat data...', className = '' }: LoadingProps) {
  return (
    <div className={`flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-xs ${className}`} role="status" aria-live="polite">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-600" />
      <span className="text-sm font-medium text-slate-500">{label}</span>
    </div>
  )
}
