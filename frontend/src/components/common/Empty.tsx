import type { ReactNode } from 'react'

interface EmptyProps {
  title: string
  description?: string
  action?: ReactNode
}

export function Empty({ title, description, action }: EmptyProps) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700" aria-hidden="true">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7h18M5 7l1 13h12l1-13M9 7V4h6v3M10 11v5m4-5v5" />
        </svg>
      </div>
      <h3 className="mt-3 text-sm font-bold text-slate-800">{title}</h3>
      {description && <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
