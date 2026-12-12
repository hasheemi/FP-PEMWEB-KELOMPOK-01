import type { StatusSetoran } from '../../types/warga'

interface StatusBadgeProps {
  status: StatusSetoran
  size?: 'sm' | 'md'
}

const STATUS_CONFIG: Record<
  StatusSetoran,
  { label: string; className: string; dotClass: string }
> = {
  DIAJUKAN: {
    label: 'Diajukan',
    className: 'bg-amber-50 text-amber-800 ring-amber-200',
    dotClass: 'bg-amber-500',
  },
  DISETUJUI: {
    label: 'Disetujui',
    className: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    dotClass: 'bg-emerald-500',
  },
  SELESAI: {
    label: 'Selesai',
    className: 'bg-teal-50 text-teal-800 ring-teal-200',
    dotClass: 'bg-teal-600',
  },
  DITOLAK: {
    label: 'Ditolak',
    className: 'bg-rose-50 text-rose-800 ring-rose-200',
    dotClass: 'bg-rose-500',
  },
  DIBATALKAN: {
    label: 'Dibatalkan',
    className: 'bg-slate-100 text-slate-700 ring-slate-200',
    dotClass: 'bg-slate-400',
  },
}

export function StatusBadge({ status, size = 'sm' }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.DIAJUKAN
  const sizeClass =
    size === 'md' ? 'px-3 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ring-1 ring-inset ${sizeClass} ${cfg.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
      {cfg.label}
    </span>
  )
}
