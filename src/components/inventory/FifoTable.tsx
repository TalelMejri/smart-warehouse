import { Link } from 'react-router'
import { useI18n } from '@/i18n'
import type { FifoPlan } from '@/rules/stock'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/hooks/useFormat'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

/** FIFO picking sequence: oldest eligible lot first, blocked lots listed with their reasons. */
export function FifoTable({
  plan,
  selectable,
  selected,
  showAllocation,
  onSelect,
}: {
  plan: FifoPlan
  selectable?: boolean
  selected?: string | null
  showAllocation?: boolean
  onSelect?: (lotId: string) => void
}) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const unit = wh.product(plan.lines[0]?.lot.productId)?.unit

  return (
    <div className="overflow-x-auto">
      <table className="table min-w-[640px]">
        <thead>
          <tr>
            <th className="w-14">{t('fifo.rank')}</th>
            <th>{t('field.lot')}</th>
            <th>{t('field.received')}</th>
            <th>{t('field.expiry')}</th>
            <th className="text-end">{t('field.quantity')}</th>
            <th>{t('fifo.eligibility')}</th>
            {showAllocation && <th className="text-end">{t('fifo.allocate')}</th>}
            {selectable && <th />}
          </tr>
        </thead>
        <tbody>
          {plan.lines.map((line) => (
            <tr key={line.lot.id} className={cn(!line.eligible && 'bg-canvas/50 text-ink-3', selected === line.lot.id && 'outline-2 -outline-offset-2 outline-forest')}>
              <td>
                {line.rank ? (
                  <span className={cn('code inline-flex size-6 items-center justify-center rounded-full text-[12px] font-semibold', line.rank === 1 ? 'bg-green text-white' : 'bg-green-50 text-forest')}>{line.rank}</span>
                ) : (
                  <span className="text-ink-3">—</span>
                )}
              </td>
              <td>
                <Link to={`/lots/${line.lot.id}`} className="code link">{line.lot.id}</Link>
                {line.lot.id === plan.oldestLotId ? (
                  <span className="chip ms-1.5 bg-green-100 text-green-700">{t('fifo.oldest')}</span>
                ) : line.lot.id === plan.newestLotId && plan.eligibleOrder.length > 1 ? (
                  <span className="chip ms-1.5 bg-canvas text-ink-2">{t('fifo.newest')}</span>
                ) : null}
                <div className="code text-[11.5px] text-ink-3">{wh.location(line.lot) ?? t('common.noLocation')}</div>
              </td>
              <td className="code text-[13px]">{f.date(line.lot.receivedAt)}</td>
              <td className="code text-[13px]">{f.date(line.lot.expiryDate)}</td>
              <td className="num text-end">{f.qty(line.lot.quantity, unit)}</td>
              <td>
                {line.eligible ? (
                  <span className="chip bg-green-50 text-green-700">{t('fifo.eligible')}</span>
                ) : (
                  line.reasons.map((r) => (
                    <span key={r} className="chip me-1 mb-0.5 bg-crit-50 text-crit">{t(`block.${r}`)}</span>
                  ))
                )}
              </td>
              {showAllocation && <td className={cn('num text-end font-semibold', line.allocate ? 'text-forest' : 'text-ink-3')}>{line.allocate ? f.qty(line.allocate, unit) : '—'}</td>}
              {selectable && (
                <td className="text-end">
                  <Button variant="secondary" size="sm" onClick={() => onSelect?.(line.lot.id)}>{t('fifo.pickThis')}</Button>
                </td>
              )}
            </tr>
          ))}
          {!plan.lines.length && (
            <tr>
              <td colSpan={8} className="py-6 text-center text-ink-3">{t('fifo.noLots')}</td>
            </tr>
          )}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-3 py-2 text-[12.5px] text-ink-2">
        <span>
          {t('fifo.totalAvailable')}: <b className="num">{f.qty(plan.totalAvailable, unit)}</b>
        </span>
        {showAllocation && !!plan.requested && (
          <span>
            {t('fifo.requested')}: <b className="num">{f.qty(plan.requested, unit)}</b>
          </span>
        )}
        {showAllocation && !!plan.shortfall && (
          <span className="font-semibold text-crit">
            {t('fifo.shortfall')}: {f.qty(plan.shortfall, unit)}
          </span>
        )}
      </div>
    </div>
  )
}
