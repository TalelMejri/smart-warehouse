import type { ReactNode } from 'react'
import { OctagonX, CircleCheck, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface GateRow {
  label: string
  value: string
  code?: boolean
}

/** Large, unmistakable outcome panel for gate checks (QC gate, FIFO, expiry). */
export function GateResult({ tone, title, text, rows, children }: { tone: 'blocked' | 'approved' | 'warning'; title: string; text?: string; rows?: GateRow[]; children?: ReactNode }) {
  const Icon = tone === 'blocked' ? OctagonX : tone === 'approved' ? CircleCheck : TriangleAlert
  return (
    <div
      className={cn(
        'animate-slide-in overflow-hidden rounded-md border-2',
        tone === 'blocked' && 'border-crit bg-crit-50',
        tone === 'approved' && 'border-green bg-green-50',
        tone === 'warning' && 'border-warn-500 bg-warn-50',
      )}
      role={tone === 'blocked' ? 'alert' : 'status'}
    >
      <div className={cn('flex items-center gap-3 px-4 py-3 text-white', tone === 'blocked' ? 'bg-crit' : tone === 'approved' ? 'bg-green' : 'bg-warn')}>
        <Icon className="size-7 shrink-0" />
        <div className="text-[19px] leading-tight font-bold tracking-tight">{title}</div>
      </div>
      <div className="space-y-2 px-4 py-3">
        {text && <p className={cn('text-[14px] font-medium', tone === 'blocked' ? 'text-crit' : tone === 'approved' ? 'text-green-700' : 'text-warn')}>{text}</p>}
        {!!rows?.length && (
          <dl className="grid grid-cols-[minmax(120px,auto)_1fr] gap-x-4 gap-y-1 text-[13.5px]">
            {rows.map((r) => (
              <div key={r.label} className="contents">
                <dt className="text-ink-2">{r.label}</dt>
                <dd className={r.code ? 'code font-semibold' : 'font-medium'}>{r.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {children}
      </div>
    </div>
  )
}
