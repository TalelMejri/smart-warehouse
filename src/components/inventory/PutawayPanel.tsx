import { Link } from 'react-router'
import { MapPin, PackageCheck, Undo2 } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { useFormat } from '@/hooks/useFormat'
import { zoneOfShelf } from '@/data/layout'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/EmptyState'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { ABC_COLOR } from '@/components/map/WarehouseMap'

/**
 * Storekeeper work list: lots decided by QC that are still in quarantine.
 * Approved lots go to storage (finished goods by ABC class), rejected/expired lots to returns.
 */
export function PutawayPanel({ focusLot }: { focusLot?: string }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const ops = useOps()
  const f = useFormat()

  const lots = wh.onHand
    .filter((l) => zoneOfShelf(l.shelfId) === 'QCQ' && l.qcStatus !== 'PENDING_QC' && l.stockStatus === 'IN_STOCK')
    .sort((a, b) => (a.qcAt ?? '').localeCompare(b.qcAt ?? ''))

  return (
    <section className="panel">
      <div className="panel-head">
        <h3 className="panel-title flex items-center gap-2">
          <PackageCheck className="size-4 text-brand" />
          {t('putaway.title')}
        </h3>
        <span className="num text-[12.5px] text-ink-3">{lots.length}</span>
      </div>
      <p className="px-4 pt-3 text-[13px] text-ink-2">{t('putaway.intro')}</p>
      {lots.length ? (
        <ul className="mt-2 divide-y divide-line">
          {lots.map((l) => {
            const p = wh.product(l.productId)
            const target = wh.storageFor(l)
            const toReturns = l.qcStatus !== 'APPROVED'
            const cls = p?.category === 'FINISHED' ? wh.abcClass(p.id) : null
            return (
              <li key={l.id} className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3', focusLot === l.id && 'bg-green-50/70 outline-2 -outline-offset-2 outline-green')}>
                <div className="min-w-[14rem] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/lots/${l.id}`} className="code link font-semibold">{l.id}</Link>
                    <StatusBadge kind="qc" value={l.qcStatus} />
                    {cls && (
                      <Badge className="code font-bold text-white" style={{ backgroundColor: ABC_COLOR[cls] }} title={t('putaway.abcClass')}>
                        {cls}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-0.5 text-[13.5px] font-medium">{p?.name}</div>
                  <div className="text-[12px] text-ink-3">
                    <span className="num">{f.qty(l.quantity, p)}</span> · <span className="code">{wh.location(l)}</span> ·{' '}
                    {t('putaway.decidedBy', { op: l.qcBy ?? '—', ts: f.dateTime(l.qcAt) })}
                  </div>
                </div>
                <div className="text-[12.5px]">
                  <div className="text-ink-3">{t('putaway.suggested')}</div>
                  {target ? (
                    <div className="code text-[15px] font-semibold text-forest">
                      {target.shelf}-P{target.position}
                      <span className="ms-1.5 text-[11.5px] font-normal text-ink-3">{t(`zoneShort.${target.zone}`)}</span>
                    </div>
                  ) : (
                    <div className="font-medium text-crit">{t('putaway.noSpace')}</div>
                  )}
                  {target && target.zone !== target.preferred && (
                    <div className="text-[11.5px] text-warn">{t('putaway.overflow', { zone: target.preferred, to: target.zone })}</div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant={toReturns ? 'destructive' : 'default'} disabled={!target} onClick={() => ops.report(wh.putAway(l.id, operatorId))}>
                    {toReturns ? <Undo2 className="size-4" /> : <PackageCheck className="size-4" />} {toReturns ? t('putaway.moveToReturns') : t('putaway.putAway')}
                  </Button>
                  <Button asChild variant="secondary">
                    <Link to={`/map?focus=${l.id}`}>
                      <MapPin className="size-4" /> {t('putaway.otherPosition')}
                    </Link>
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState icon={PackageCheck} title={t('putaway.empty')} />
      )}
    </section>
  )
}
