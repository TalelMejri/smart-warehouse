import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Printer, Map as MapIcon, ShieldCheck, OctagonX, Info, Check, ScanLine } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { EventType } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/hooks/useFormat'
import { lotUrl } from '@/services/qr'
import { blockReasons, daysToExpiry, expiryState } from '@/rules/stock'
import { zoneOfShelf } from '@/data/layout'
import { useRole } from '@/hooks/useAuth'
import { can, canOpen } from '@/auth/roles'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/PageHeader'
import { QrCode } from '@/components/trace/QrCode'
import { EventTimeline } from '@/components/trace/EventTimeline'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { EmptyState } from '@/components/ui/EmptyState'
import { WarehouseMap } from '@/components/map/WarehouseMap'

const STAGES: { type: EventType; key: string }[] = [
  { type: 'RECEIPT', key: 'receiving' },
  { type: 'QC_DECISION', key: 'qc' },
  { type: 'PUTAWAY', key: 'storage' },
  { type: 'TRANSFER', key: 'transfer' },
  { type: 'PRODUCTION_PICK', key: 'picking' },
  { type: 'PRODUCTION_SUPPLY', key: 'supply' },
]

export default function LotPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const role = useRole()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const id = String(useParams().id ?? '').toUpperCase()
  const lot = wh.lot(id)
  const p = wh.product(lot?.productId)
  const fromScan = params.get('via') === 'scan'

  if (!lot || !p)
    return (
      <EmptyState title={t('lot.notFound', { id })} text={t('lot.notFoundText')}>
        <Button asChild>
          <Link to="/scan">{t('nav.scan')}</Link>
        </Button>
      </EmptyState>
    )

  const history = wh.lotHistory(lot.id)
  const children = wh.childLots(lot.id)
  const mode = p.category === 'FINISHED' ? 'DISPATCH' : 'PICK'
  const gate = blockReasons(lot, p, wh.today, mode)
  const exp = expiryState(lot, wh.today, wh.settings)
  const days = daysToExpiry(lot, wh.today)
  const zone = zoneOfShelf(lot.shelfId)
  const list = mode === 'DISPATCH' ? [...STAGES.slice(0, 4), { type: 'DISPATCH' as EventType, key: 'dispatch' }] : STAGES
  const stages = list.map((s) => ({ ...s, reached: history.some((e) => e.type === s.type && e.status !== 'BLOCKED') }))
  const GateIcon = gate.length ? OctagonX : ShieldCheck
  const toMap = () => navigate(`/map?focus=${lot.id}`)

  return (
    <>
      {fromScan && (
        <div className="mb-4 flex items-start gap-2 rounded-md border border-info/30 bg-info-50 px-3 py-2.5 text-[13.5px] text-info">
          <ScanLine className="mt-0.5 size-4 shrink-0" />
          <span>{t('lot.scanNote')}</span>
        </div>
      )}

      <PageHeader title={`${lot.id} — ${p.name}`} subtitle={t('lot.subtitle')}>
        {lot.shelfId && (
          <Button asChild variant="secondary">
            <Link to={`/map?focus=${lot.id}`}>
              <MapIcon className="size-4" /> {t('product.showOnMap')}
            </Link>
          </Button>
        )}
        {canOpen(role, '/labels') && (
          <Button asChild variant="secondary">
            <Link to={`/labels?lot=${lot.id}`}>
              <Printer className="size-4" /> {t('labels.print')}
            </Link>
          </Button>
        )}
        {lot.qcStatus === 'PENDING_QC' && can(role, 'qcDecision') && (
          <Button asChild>
            <Link to={`/quality?lot=${lot.id}`}>
              <ShieldCheck className="size-4" /> {t('quality.decide')}
            </Link>
          </Button>
        )}
      </PageHeader>

      {/* stage progress */}
      <ol className="panel mb-4 flex overflow-x-auto p-1">
        {stages.map((s, i) => (
          <li key={s.key} className={cn('flex min-w-[118px] flex-1 items-center gap-2 px-3 py-2.5', i > 0 && 'border-s border-line')}>
            <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-[12px]', s.reached ? 'bg-green text-white' : 'border border-line-strong text-ink-3')}>
              {s.reached ? <Check className="size-3.5" /> : <span className="code">{i + 1}</span>}
            </span>
            <span className={cn('text-[13px] leading-tight', s.reached ? 'font-medium text-ink' : 'text-ink-3')}>{t(`stage.${s.key}`)}</span>
          </li>
        ))}
      </ol>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="panel">
            <div className="panel-head">
              <h3 className="panel-title">{t('lot.identity')}</h3>
              <div className="flex flex-wrap gap-1.5">
                <StatusBadge kind="qc" value={lot.qcStatus} size="md" />
                <StatusBadge kind="stock" value={lot.stockStatus} size="md" />
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 p-4 text-sm md:grid-cols-3">
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.productId')}</dt>
                <dd>
                  <Link to={`/products/${p.id}`} className="code link">{p.id}</Link>
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.productName')}</dt>
                <dd className="font-medium">{p.name}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.category')}</dt>
                <dd>{t(`category.${p.category}`)}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.lotNumber')}</dt>
                <dd className="code font-semibold">{lot.lotNumber}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.supplier')}</dt>
                <dd>{lot.supplier === 'In-house production' ? t('common.inHouse') : lot.supplier}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.reference')}</dt>
                <dd className="code">{lot.reference ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.received')}</dt>
                <dd className="code">{f.dateTime(lot.receivedAt)}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.manufactured')}</dt>
                <dd className="code">{f.date(lot.manufacturedAt)}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.expiry')}</dt>
                <dd className="flex flex-wrap items-center gap-1.5">
                  <span className="code">{f.date(lot.expiryDate)}</span>
                  {exp !== 'NONE' && <StatusBadge kind="expiry" value={exp} />}
                  {days !== null && <span className="text-[12px] text-ink-3">{days < 0 ? t('expiry.daysAgo', { n: -days }) : t('expiry.daysLeft', { n: days })}</span>}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.quantity')}</dt>
                <dd className="num text-[16px] font-semibold">{f.qty(lot.quantity, p)}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.initialQuantity')}</dt>
                <dd className="num">{f.qty(lot.initialQuantity, p)}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.unit')}</dt>
                <dd>{t(`unit.${p.unit}`)}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.zone')}</dt>
                <dd>{zone ? t(`zone.${zone}`) : '—'}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.shelfPosition')}</dt>
                <dd className={cn('code font-semibold', !lot.shelfId && lot.stockStatus === 'IN_STOCK' && 'text-warn')}>
                  {wh.location(lot) ?? (lot.stockStatus === 'IN_STOCK' ? t('common.noLocation') : '—')}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-ink-3">{t('field.qcDecision')}</dt>
                <dd className="code text-[13px]">{lot.qcBy ? `${lot.qcBy} · ${f.dateTime(lot.qcAt)}` : '—'}</dd>
              </div>
              {lot.parentLotId && (
                <div>
                  <dt className="text-[12px] text-ink-3">{t('field.parentLot')}</dt>
                  <dd>
                    <Link to={`/lots/${lot.parentLotId}`} className="code link">{lot.parentLotId}</Link>
                  </dd>
                </div>
              )}
              {children.length > 0 && (
                <div className="col-span-2">
                  <dt className="text-[12px] text-ink-3">{t('field.subLots')}</dt>
                  <dd className="flex flex-wrap gap-2">
                    {children.map((c) => (
                      <Link key={c.id} to={`/lots/${c.id}`} className="code link">{c.id}</Link>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
            {lot.note && <p className="mx-4 mb-4 rounded-sm bg-warn-50 px-3 py-2 text-[13px] text-warn">{f.text(lot.note)}</p>}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h3 className="panel-title">{t('lot.history')}</h3>
              <span className="num text-[12.5px] text-ink-3">{t('lot.eventsCount', { n: history.length })}</span>
            </div>
            <div className="panel-body">
              <EventTimeline events={history} focusLot={lot.id} />
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="panel flex flex-col items-center gap-2 p-4 text-center">
            <QrCode value={lotUrl(lot.id, wh.settings.qrBaseUrl)} size={176} label={lot.id} />
            <p className="text-[12px] text-ink-3">{t('lot.qrNote')}</p>
          </section>

          <section className="panel overflow-hidden">
            <div className={cn('flex items-center gap-2 px-4 py-3 text-white', gate.length ? 'bg-crit' : 'bg-green')}>
              <GateIcon className="size-5" />
              <span className="font-semibold">{gate.length ? t('lot.gateBlocked', { mode: t(`lot.mode.${mode}`) }) : t('lot.gateOpen', { mode: t(`lot.mode.${mode}`) })}</span>
            </div>
            {gate.length ? (
              <ul className="space-y-1 px-4 py-3 text-[13px]">
                {gate.map((r) => (
                  <li key={r} className="flex items-start gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-crit" />
                    {t(`block.${r}`)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-3 text-[13px] text-ink-2">{t('lot.gateOpenText')}</p>
            )}
            <p className="flex items-start gap-2 border-t border-line px-4 py-2.5 text-[12px] text-ink-3">
              <Info className="mt-0.5 size-3.5 shrink-0" />
              {t('lot.gateNote')}
            </p>
          </section>

          {lot.shelfId && (
            <section className="panel p-2">
              <WarehouseMap compact onlyZone={zone} highlight={[`${lot.shelfId}#${lot.position}`, lot.shelfId]} selectedShelf={lot.shelfId} onShelf={toMap} onZone={toMap} />
            </section>
          )}
        </div>
      </div>
    </>
  )
}
