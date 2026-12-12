import type { PaginationMeta } from '../../types/warga'
import { formatAngka } from '../../utils/format'

interface PaginationProps {
  meta: PaginationMeta
  itemLabel?: string
  onPageChange: (nextPage: number) => void
}

export function Pagination({
  meta,
  itemLabel = 'data',
  onPageChange,
}: PaginationProps) {
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 text-xs sm:flex-row">
      <p className="text-slate-500">
        Halaman{' '}
        <span className="font-bold text-slate-800">{meta.page}</span> dari{' '}
        <span className="font-bold text-slate-800">{meta.totalPages}</span> •
        Total{' '}
        <span className="font-bold text-slate-800">
          {formatAngka(meta.total)}
        </span>{' '}
        {itemLabel}
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={meta.page <= 1}
          onClick={() => onPageChange(meta.page - 1)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
        >
          ← Sebelumnya
        </button>
        <button
          type="button"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPageChange(meta.page + 1)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-45"
        >
          Berikutnya →
        </button>
      </div>
    </div>
  )
}
