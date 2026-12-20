import { useI18n } from '@/i18n'
import { cn } from '@/lib/utils'
import { Badge } from './badge'

const STYLES: Record<string, string> = {
  APPROVED: 'bg-green-100 text-green-700',
  PENDING_QC: 'text-[#8a4b00] border border-[#e2b26b] dark:text-[#ffd08a] dark:border-[#8a6420] [background:var(--tape)]',
  REJECTED: 'bg-crit-100 text-crit',
  EXPIRED: 'bg-[#3b1d1a] text-white dark:bg-[#6b2a24]',
  IN_STOCK: 'bg-green-50 text-green-700',
  STAGED: 'bg-[#efe9f7] text-[#5b3f86] dark:bg-[#2a2140] dark:text-[#c9b6f0]',
  CONSUMED: 'bg-canvas text-ink-2',
  DISPATCHED: 'bg-info-50 text-info',
  SCRAPPED: 'bg-canvas text-ink-3 line-through',
  RETURNED: 'bg-canvas text-ink-2',
  CRITICAL: 'bg-crit text-white',
  WARNING: 'bg-warn-100 text-warn',
  INFO: 'bg-info-50 text-info',
  NONE: 'bg-canvas text-ink-3',
  OK: 'bg-green-50 text-green-700',
  OPEN: 'bg-warn-100 text-warn',
  RESOLVED: 'bg-green-50 text-green-700',
  COMPLETED: 'bg-green-50 text-green-700',
  BLOCKED: 'bg-crit text-white',
  MATCH: 'bg-green-50 text-green-700',
  DISCREPANCY: 'bg-crit-100 text-crit',
  ADJUSTED: 'bg-info-50 text-info',
  CLEARED: 'bg-canvas text-ink-2',
}

export type BadgeKind = 'qc' | 'stock' | 'severity' | 'expiry' | 'alert' | 'event' | 'count'

/** One badge for every status family: qc, stock, severity, expiry, alert, event. */
export function StatusBadge({ kind, value, size, className }: { kind: BadgeKind; value: string; size?: 'sm' | 'md'; className?: string }) {
  const { t } = useI18n()
  const label =
    kind === 'expiry' ? t(`expiry.${value}`)
    : kind === 'severity' ? t(`severity.${value}`)
    : kind === 'alert' || kind === 'event' || kind === 'count' ? t(`status.${value}`)
    : t(`${kind}.${value}`)
  return (
    <Badge size={size} className={cn(STYLES[value] ?? 'bg-canvas text-ink-2', className)}>
      {label}
    </Badge>
  )
}
