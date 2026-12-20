import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

export function StatCard({
  label,
  value,
  hint,
  tone,
  icon: Icon,
  to,
}: {
  label: string
  value: string | number
  hint?: string
  tone?: 'default' | 'warn' | 'crit' | 'good'
  icon?: LucideIcon
  to?: string
}) {
  const body = (
    <>
      <div className="flex items-start gap-2 text-[13px] text-ink-2">
        {Icon && <Icon className={cn('mt-px size-4 shrink-0', tone === 'warn' ? 'text-warn' : tone === 'crit' ? 'text-crit' : 'text-brand')} />}
        <span className="leading-tight">{label}</span>
      </div>
      <div className={cn('num text-[26px] leading-8 font-semibold', tone === 'warn' && 'text-warn', tone === 'crit' && 'text-crit')}>{value}</div>
      {hint && <div className="text-[12px] text-ink-3">{hint}</div>}
    </>
  )
  const cls = 'panel group flex flex-col gap-1 px-4 py-3.5'
  return to ? (
    <Link to={to} className={cn(cls, 'hover:border-brand')}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  )
}
