import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ShieldCheck, ShieldX, Warehouse, Undo2, Trash2, Truck } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { Lot } from '@/models/types'
import { useCan } from '@/hooks/useAuth'
import { useWarehouseStore, warehouse } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { useFormat } from '@/hooks/useFormat'
import { zoneOfShelf } from '@/data/layout'
import { blockReasons, isOnHand, suggestLocation } from '@/rules/stock'
import { hoursSince } from '@/utils/date'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { EmptyState } from '@/components/ui/EmptyState'
import { QcDecisionDialog } from '@/components/inventory/QcDecisionDialog'

const RULES = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']
type Decision = 'APPROVED' | 'REJECTED'

export default function QualityPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const notify = useUiStore((s) => s.notify)
  const ops = useOps()
  const f = useFormat()
  const allowed = useCan()
  const [params] = useSearchParams()

  // A lot passed in the URL (?lot=…) opens its QC decision directly when it is pending.
  const [dialogLot, setDialogLot] = useState<string | null>(() => {
    const id = params.get('lot')
    return id && warehouse.api.lot(id)?.qcStatus === 'PENDING_QC' && allowed('qcDecision') ? id : null
  })
  const [preset, setPreset] = useState<Decision>('APPROVED')

  const pending = wh.onHand.filter((l) => l.qcStatus === 'PENDING_QC').sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
  // Decided lots still in quarantine: the storekeepers have been notified to move them.
  const toPutAway = wh.onHand.filter((l) => l.qcStatus === 'APPROVED' && zoneOfShelf(l.shelfId) === 'QCQ')
  const blocked = wh.onHand.filter((l) => l.qcStatus === 'REJECTED' || l.qcStatus === 'EXPIRED')
  const decisions = wh.events.filter((e) => e.type === 'QC_DECISION').slice(-10).reverse()
  const finishedGate = wh.onHand
    .filter((l) => wh.product(l.productId)?.category === 'FINISHED' && l.stockStatus === 'IN_STOCK')
    .map((l) => ({ l, reasons: blockReasons(l, wh.product(l.productId), wh.today, 'DISPATCH') }))
  const blockedAttempts = wh.events.filter((e) => e.type === 'BLOCKED').length

  function open(id: string, d: Decision = 'APPROVED') {
    setPreset(d)
    setDialogLot(id)
  }
  function toReturns(l: Lot) {
    const pos = suggestLocation(l, wh.product(l.productId), 'RET', wh.lots, wh.today)
    if (!pos) return notify('error', t('ops.noSpace', { zone: 'RET' }))
    ops.report(wh.moveLot(l.id, pos.shelf, pos.position, operatorId))
  }
  function exit(l: Lot, type: 'RETURN_TO_SUPPLIER' | 'SCRAP') {
    ops.report(wh.exitStock({ lotId: l.id, quantity: l.quantity, type, reason: type === 'SCRAP' ? t('quality.scrapReason') : t('quality.returnReason') }, operatorId))
  }

  return (
    <>
      <PageHeader title={t('quality.title')} subtitle={t('quality.subtitle')} />

      <section className="mb-4 grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="panel">
          <div className="panel-head">
            <h3 className="panel-title">{t('quality.rulesTitle')}</h3>
            <span className="text-[12.5px] text-ink-3">{t('quality.rulesNote')}</span>
          </div>
          <ol className="grid gap-x-6 gap-y-2 p-4 text-[13.5px] sm:grid-cols-2">
            {RULES.map((r, i) => (
              <li key={r} className="flex gap-2.5">
                <span className="code mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-forest text-[11px] text-white">{i + 1}</span>
                {t(`quality.rules.${r}`)}
              </li>
            ))}
          </ol>
        </div>
        <div className="panel grid grid-cols-2 gap-px overflow-hidden bg-line">
          <div className="bg-surface p-4">
            <div className="text-[12.5px] text-ink-2">{t('quality.pending')}</div>
            <div className="num text-[26px] font-semibold text-warn">{pending.length}</div>
          </div>
          <div className="bg-surface p-4">
            <div className="text-[12.5px] text-ink-2">{t('quality.blockedAttempts')}</div>
            <div className="num text-[26px] font-semibold text-crit">{blockedAttempts}</div>
          </div>
          <div className="bg-surface p-4">
            <div className="text-[12.5px] text-ink-2">{t('quality.toPutAway')}</div>
            <div className="num text-[26px] font-semibold">{toPutAway.length}</div>
          </div>
          <div className="bg-surface p-4">
            <div className="text-[12.5px] text-ink-2">{t('quality.blockedLots')}</div>
            <div className="num text-[26px] font-semibold">{blocked.length}</div>
          </div>
        </div>
      </section>

      <section className="panel mb-4">
        <div className="panel-head">
          <h3 className="panel-title">{t('quality.queue')}</h3>
          <span className="text-[12.5px] text-ink-3">{t('quality.queueNote', { h: wh.settings.pendingQcMaxHours })}</span>
        </div>
        <div className="overflow-x-auto">
          {pending.length ? (
            <table className="table min-w-[820px]">
              <thead>
                <tr>
                  <th>{t('field.lot')}</th>
                  <th>{t('field.product')}</th>
                  <th>{t('field.location')}</th>
                  <th className="text-end">{t('field.quantity')}</th>
                  <th>{t('quality.waiting')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {pending.map((l) => {
                  const hours = hoursSince(l.receivedAt)
                  return (
                    <tr key={l.id}>
                      <td>
                        <Link to={`/lots/${l.id}`} className="code link">{l.id}</Link>
                      </td>
                      <td>
                        <div className="font-medium">{wh.product(l.productId)?.name}</div>
                        <div className="text-[12px] text-ink-3">{t(`category.${wh.product(l.productId)?.category}`)}</div>
                      </td>
                      <td className="code text-[13px]">{wh.location(l)}</td>
                      <td className="num text-end">{f.qty(l.quantity, wh.product(l.productId))}</td>
                      <td className={cn('num', hours > wh.settings.pendingQcMaxHours && 'font-semibold text-warn')}>{t('common.hours', { n: Math.floor(hours) })}</td>
                      <td className="text-end whitespace-nowrap">
                        {allowed('qcDecision') ? (
                          <>
                            <Button variant="green" size="sm" className="me-1.5" onClick={() => open(l.id, 'APPROVED')}>
                              <ShieldCheck className="size-3.5" /> {t('quality.approve')}
                            </Button>
                            <Button variant="secondary" size="sm" className="text-crit" onClick={() => open(l.id, 'REJECTED')}>
                              <ShieldX className="size-3.5" /> {t('quality.reject')}
                            </Button>
                          </>
                        ) : (
                          <span className="text-[12.5px] text-ink-3">{t('quality.inspectorOnly')}</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <EmptyState icon={ShieldCheck} title={t('quality.queueEmpty')} text={t('quality.queueEmptyText')} />
          )}
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="panel">
          <div className="panel-head">
            <h3 className="panel-title flex items-center gap-2">
              <Truck className="size-4 text-info" />
              {t('quality.dispatchGate')}
            </h3>
            <span className="text-[12.5px] text-ink-3">{t('quality.dispatchGateNote')}</span>
          </div>
          <ul className="divide-y divide-line">
            {finishedGate.map((g) => (
              <li key={g.l.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[13.5px]">
                <Link to={`/lots/${g.l.id}`} className="code link w-20">{g.l.id}</Link>
                <span className="min-w-[9rem] flex-1">{wh.product(g.l.productId)?.name}</span>
                <StatusBadge kind="qc" value={g.l.qcStatus} />
                {g.reasons.length ? <span className="chip bg-crit text-white">{t('gate.blockedShort')}</span> : <span className="chip bg-green text-white">{t('gate.allowedShort')}</span>}
                {allowed('dispatch') && (
                  <Button asChild variant="ghost" size="sm">
                    <Link to={`/inventory?tab=exit&lot=${g.l.id}`}>{t('quality.tryDispatch')}</Link>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          {toPutAway.length > 0 && (
            <div className="panel">
              <div className="panel-head">
                <h3 className="panel-title">{t('quality.toPutAway')}</h3>
              </div>
              <ul className="divide-y divide-line">
                {toPutAway.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[13.5px]">
                    <Link to={`/lots/${l.id}`} className="code link w-20">{l.id}</Link>
                    <span className="min-w-[9rem] flex-1">{wh.product(l.productId)?.name}</span>
                    <span className="code text-[12.5px] text-ink-3">{wh.location(l)}</span>
                    <span className="inline-flex items-center gap-1 text-[12.5px] text-ink-2">
                      <Warehouse className="size-3.5" /> {wh.storageFor(l) ? `${wh.storageFor(l)!.shelf}-P${wh.storageFor(l)!.position}` : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="panel">
            <div className="panel-head">
              <h3 className="panel-title">{t('quality.blockedLots')}</h3>
            </div>
            <ul className="divide-y divide-line">
              {blocked.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[13.5px]">
                  <Link to={`/lots/${l.id}`} className="code link w-20">{l.id}</Link>
                  <span className="min-w-[9rem] flex-1">{wh.product(l.productId)?.name}</span>
                  <StatusBadge kind="qc" value={l.qcStatus} />
                  <span className="code text-[12px] text-ink-3">{wh.location(l) ?? '—'}</span>
                  {allowed('returnScrap') && (
                    <>
                      {zoneOfShelf(l.shelfId) !== 'RET' && isOnHand(l) && (
                        <Button variant="secondary" size="sm" onClick={() => toReturns(l)}>
                          <Warehouse className="size-3.5" /> {t('quality.toReturns')}
                        </Button>
                      )}
                      {l.qcStatus === 'REJECTED' && (
                        <Button variant="secondary" size="sm" onClick={() => exit(l, 'RETURN_TO_SUPPLIER')}>
                          <Undo2 className="size-3.5" /> {t('exit.RETURN_TO_SUPPLIER')}
                        </Button>
                      )}
                      <Button variant="secondary" size="sm" onClick={() => exit(l, 'SCRAP')}>
                        <Trash2 className="size-3.5" /> {t('exit.SCRAP')}
                      </Button>
                    </>
                  )}
                </li>
              ))}
              {!blocked.length && <li className="px-4 py-5 text-center text-[13px] text-ink-3">{t('quality.noBlocked')}</li>}
            </ul>
          </div>
          <div className="panel">
            <div className="panel-head">
              <h3 className="panel-title">{t('quality.decisions')}</h3>
            </div>
            <ul className="divide-y divide-line">
              {decisions.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-2 px-4 py-2 text-[13px]">
                  <Link to={`/lots/${e.lotId}`} className="code link w-20">{e.lotId}</Link>
                  <StatusBadge kind="qc" value={e.newValue ?? ''} />
                  <span className="code text-ink-2">{e.operatorId}</span>
                  <span className="min-w-0 flex-1 truncate text-ink-3">{f.text(e.reason)}</span>
                  <span className="code text-[12px] text-ink-3">{f.dateTime(e.ts)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>

      <QcDecisionDialog open={!!dialogLot} lotId={dialogLot} preset={preset} onClose={() => setDialogLot(null)} onDone={() => setDialogLot(null)} />
    </>
  )
}
