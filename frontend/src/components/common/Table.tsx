import type { ReactNode } from 'react'

export interface TableColumn<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  className?: string
}

interface TableProps<T> {
  columns: TableColumn<T>[]
  rows: T[]
  getRowKey: (row: T) => string | number
  empty?: ReactNode
}

export function Table<T>({ columns, rows, getRowKey, empty }: TableProps<T>) {
  if (rows.length === 0) return <>{empty ?? null}</>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-slate-50 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
          <tr>{columns.map((column) => <th key={column.key} scope="col" className={`px-4 py-3 ${column.className ?? ''}`}>{column.header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((row) => <tr key={getRowKey(row)} className="transition hover:bg-slate-50/70">{columns.map((column) => <td key={column.key} className={`px-4 py-3.5 align-middle ${column.className ?? ''}`}>{column.render(row)}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  )
}
