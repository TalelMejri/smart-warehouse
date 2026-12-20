import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useI18n } from '@/i18n'
import type { Lot } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/hooks/useFormat'
import { expiryState, daysToExpiry } from '@/rules/stock'
import { StatusBadge } from '@/components/ui/StatusBadge'

export function LotCard({ lot, position, children }: { lot: Lot; position?: number; children?: ReactNode }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const p = wh.product(lot.productId)
  const exp = expiryState(lot, wh.today, wh.settings)
  const days = daysToExpiry(lot, wh.today)

  return (
    <div className="rounded-sm border border-line bg-surface p-3">
      <div className="flex items-start gap-2">
        {!!position && <span className="code mt-0.5 rounded-xs bg-canvas px-1.5 py-0.5 text-[11px] text-ink-2">P{position}</span>}
        <div className="min-w-0 flex-1">
          <Link to={`/lots/${lot.id}`} className="code link text-[14px]">{lot.id}</Link>
          <div className="truncate text-[13.5px] font-medium">{p?.name}</div>
          <div className="code text-[12px] text-ink-3">{lot.productId}</div>
        </div>
        <StatusBadge kind="qc" value={lot.qcStatus} />
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12.5px]">
        <dt className="text-ink-3">{t('field.quantity')}</dt>
        <dd className="num font-medium">{f.qty(lot.quantity, p)}</dd>
        <dt className="text-ink-3">{t('field.received')}</dt>
        <dd className="code">{f.date(lot.receivedAt)}</dd>
        <dt className="text-ink-3">{t('field.expiry')}</dt>
        <dd className="flex flex-wrap items-center gap-1">
          <span className="code">{f.date(lot.expiryDate)}</span>
          {exp !== 'NONE' && exp !== 'OK' && <StatusBadge kind="expiry" value={exp} />}
          {days !== null && exp !== 'NONE' && (
            <span className="text-[11.5px] text-ink-3">{days < 0 ? t('expiry.daysAgo', { n: -days }) : t('expiry.daysLeft', { n: days })}</span>
          )}
        </dd>
        {lot.stockStatus !== 'IN_STOCK' && (
          <>
            <dt className="text-ink-3">{t('field.stockStatus')}</dt>
            <dd>
              <StatusBadge kind="stock" value={lot.stockStatus} />
            </dd>
          </>
        )}
      </dl>
      {children && <div className="mt-2.5 flex flex-wrap gap-1.5">{children}</div>}
    </div>
  )
}
