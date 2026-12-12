const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  DIAJUKAN: { label: 'Diajukan', className: 'bg-amber-50 text-amber-800 ring-amber-200' },
  DISETUJUI: { label: 'Disetujui', className: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  DIPROSES: { label: 'Diproses', className: 'bg-sky-50 text-sky-800 ring-sky-200' },
  SELESAI: { label: 'Selesai', className: 'bg-teal-50 text-teal-800 ring-teal-200' },
  DITOLAK: { label: 'Ditolak', className: 'bg-rose-50 text-rose-800 ring-rose-200' },
  DIBATALKAN: { label: 'Dibatalkan', className: 'bg-slate-100 text-slate-700 ring-slate-200' },
  AKTIF: { label: 'Aktif', className: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  NONAKTIF: { label: 'Nonaktif', className: 'bg-slate-100 text-slate-700 ring-slate-200' },
}

interface StatusBadgeProps {
  status: string
  size?: 'sm' | 'md'
}

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const config = STATUS_STYLES[status] ?? {
    label: status.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()),
    className: 'bg-slate-100 text-slate-700 ring-slate-200',
  }

  return (
    <span className={`inline-flex items-center rounded-full font-semibold ring-1 ring-inset ${size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]'} ${config.className}`}>
      {config.label}
    </span>
  )
}
