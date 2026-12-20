import { Link } from 'react-router'
import { Boxes, Package, Weight, ShieldAlert, Hourglass, OctagonX, Siren, Warehouse, Map as MapIcon, ArrowRight } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { Category, QcStatus } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/hooks/useFormat'
import { expiryState } from '@/rules/stock'
import { MOVEMENT_TYPES } from '@/rules/kpi'
import { addDays, dateOf } from '@/utils/date'
import { categorical, neutral, statusColor } from '@/components/charts/setup'
import { useTheme } from '@/stores/theme'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatCard } from '@/components/ui/StatCard'
import { StatusBadge } from '@/components/ui/StatusBadge'
import AppChart from '@/components/charts/AppChart'
import { EVENT_ICON } from '@/components/trace/eventIcons'

const CATS: Category[] = ['RAW_MATERIAL', 'PACKAGING', 'FINISHED']
const QCS: QcStatus[] = ['APPROVED', 'PENDING_QC', 'REJECTED', 'EXPIRED']
const EXP = ['NONE', 'OK', 'WARNING', 'CRITICAL', 'EXPIRED'] as const
const SEVERITY_ORDER = { CRITICAL: 0, WARNING: 1, INFO: 2 }

export default function OverviewPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const mode = useTheme((s) => s.mode)

  const inStock = wh.onHand
  const qtyMap: Record<string, number> = {}
  for (const l of inStock) {
    const u = wh.product(l.productId)?.unit ?? '?'
    qtyMap[u] = (qtyMap[u] ?? 0) + l.quantity
  }
  const qtyByUnit = Object.entries(qtyMap)
  const pendingQc = inStock.filter((l) => l.qcStatus === 'PENDING_QC').length
  const expiring = inStock.filter((l) => ['WARNING', 'CRITICAL'].includes(expiryState(l, wh.today, wh.settings)) && l.qcStatus !== 'EXPIRED').length
  const expired = inStock.filter((l) => l.qcStatus === 'EXPIRED' || expiryState(l, wh.today, wh.settings) === 'EXPIRED').length
  const critical = wh.openAlerts.filter((a) => a.severity === 'CRITICAL').length

  const byCategory = CATS.map((c) => inStock.filter((l) => wh.product(l.productId)?.category === c).length)
  const zones = wh.occupancy.zones

  const days = Array.from({ length: 14 }, (_, i) => addDays(wh.today, i - 13))
  const perDay: Record<string, number> = {}
  for (const e of wh.events) if (MOVEMENT_TYPES.includes(e.type) && e.status === 'COMPLETED') perDay[dateOf(e.ts)] = (perDay[dateOf(e.ts)] ?? 0) + 1
  const daily = days.map((d) => perDay[d] ?? 0)

  const byQc = QCS.map((q) => inStock.filter((l) => l.qcStatus === q).length)
  const byExpiry = EXP.map((x) => inStock.filter((l) => (l.qcStatus === 'EXPIRED' ? 'EXPIRED' : expiryState(l, wh.today, wh.settings)) === x).length)

  const recent = wh.events.filter((e) => MOVEMENT_TYPES.includes(e.type) || e.type === 'BLOCKED' || e.type === 'QC_DECISION').slice(-8).reverse()
  const topAlerts = [...wh.openAlerts]
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6)

  return (
    <>
      <PageHeader title={t('overview.title')} subtitle={t('overview.subtitle', { date: wh.today })}>
        <Button asChild>
          <Link to="/map">
            <MapIcon className="size-4" /> {t('overview.openMap')}
          </Link>
        </Button>
      </PageHeader>

      <p className="mb-4 flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
        <span className="demo-badge">{t('common.demoData')}</span>
        {t('overview.dataNote')}
      </p>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        <StatCard icon={Boxes} label={t('overview.kpi.products')} value={wh.products.length} to="/products" />
        <StatCard icon={Package} label={t('overview.kpi.lots')} value={inStock.length} hint={t('overview.kpi.lotsHint', { n: wh.lots.length })} to="/inventory" />
        <div className="panel col-span-2 flex flex-col gap-1 px-4 py-3.5">
          <div className="flex items-center gap-2 text-[13px] text-ink-2">
            <Weight className="size-4 text-brand" />
            {t('overview.kpi.quantity')}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-0.5">
            {qtyByUnit.map(([u, v]) => (
              <span key={u} className="num text-[20px] leading-8 font-semibold">
                {f.num(v, 0)}
                <span className="ms-1 text-[13px] font-normal text-ink-2">{t(`unit.${u}`)}</span>
              </span>
            ))}
          </div>
          <div className="text-[12px] text-ink-3">{t('overview.kpi.quantityHint')}</div>
        </div>
        <StatCard icon={ShieldAlert} label={t('overview.kpi.pendingQc')} value={pendingQc} tone="warn" to="/quality" />
        <StatCard icon={Hourglass} label={t('overview.kpi.expiring')} value={expiring} tone="warn" hint={t('overview.kpi.expiringHint', { n: wh.settings.expiryWarningDays })} to="/alerts" />
        <StatCard icon={OctagonX} label={t('overview.kpi.expired')} value={expired} tone="crit" to="/alerts" />
        <StatCard icon={Siren} label={t('overview.kpi.critical')} value={critical} tone="crit" hint={t('overview.kpi.openAlerts', { n: wh.openAlerts.length })} to="/alerts" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="panel lg:col-span-2">
          <div className="panel-head">
            <h3 className="panel-title">{t('overview.chart.zones')}</h3>
            <span className="num text-[13px] text-ink-2">
              <Warehouse className="me-1 inline size-4" />
              {wh.occupancy.used}/{wh.occupancy.total} · {f.pct(wh.occupancy.pct, 0)}
            </span>
          </div>
          <div className="panel-body">
            <AppChart
              type="bar"
              horizontal
              stacked
              height={260}
              summary={t('overview.chart.zones')}
              labels={zones.map((z) => t(`zone.${z.code}`))}
              datasets={[
                { label: t('map.occupied'), data: zones.map((z) => z.used), color: '#159568' },
                { label: t('map.available'), data: zones.map((z) => z.total - z.used), color: neutral(mode) },
              ]}
            />
          </div>
        </div>
        <div className="panel">
          <div className="panel-head">
            <h3 className="panel-title">{t('overview.chart.qc')}</h3>
          </div>
          <div className="panel-body">
            <AppChart
              type="doughnut"
              height={260}
              summary={t('overview.chart.qc')}
              labels={QCS.map((q) => t(`qc.${q}`))}
              datasets={[{ label: t('field.lots'), data: byQc, color: QCS.map((q) => statusColor(mode)[q]) }]}
            />
          </div>
        </div>
        <div className="panel">
          <div className="panel-head">
            <h3 className="panel-title">{t('overview.chart.category')}</h3>
          </div>
          <div className="panel-body">
            <AppChart type="bar" height={230} summary={t('overview.chart.category')} labels={CATS.map((c) => t(`category.${c}`))} datasets={[{ label: t('field.lots'), data: byCategory, color: categorical(mode) }]} />
          </div>
        </div>
        <div className="panel">
          <div className="panel-head">
            <h3 className="panel-title">{t('overview.chart.daily')}</h3>
          </div>
          <div className="panel-body">
            <AppChart type="bar" height={230} summary={t('overview.chart.daily')} labels={days.map((d) => d.slice(5))} datasets={[{ label: t('overview.chart.movements'), data: daily, color: '#3a74a8' }]} />
          </div>
        </div>
        <div className="panel">
          <div className="panel-head">
            <h3 className="panel-title">{t('overview.chart.expiry')}</h3>
          </div>
          <div className="panel-body">
            <AppChart
              type="bar"
              height={230}
              summary={t('overview.chart.expiry')}
              labels={EXP.map((x) => t(`expiry.${x}`))}
              datasets={[{ label: t('field.lots'), data: byExpiry, color: EXP.map((x) => statusColor(mode)[x]) }]}
            />
          </div>
        </div>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-5">
        <div className="panel lg:col-span-3">
          <div className="panel-head">
            <h3 className="panel-title">{t('overview.recent')}</h3>
            <Link to="/audit" className="link inline-flex items-center gap-1 text-[13px]">
              {t('overview.allEvents')} <ArrowRight className="size-3.5 rtl:rotate-180" />
            </Link>
          </div>
          <ul className="divide-y divide-line">
            {recent.map((e) => {
              const Icon = EVENT_ICON[e.type]
              return (
                <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Icon className={cn('size-4 shrink-0', e.status === 'BLOCKED' ? 'text-crit' : 'text-ink-3')} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-[13.5px]">
                      <span className="font-medium">{t(`event.${e.type}`)}</span>
                      {e.lotId && <Link to={`/lots/${e.lotId}`} className="code link text-[12.5px]">{e.lotId}</Link>}
                      {e.status !== 'COMPLETED' && <StatusBadge kind="event" value={e.status} />}
                    </div>
                    <div className="code truncate text-[12px] text-ink-3">
                      {e.from ?? '—'} → {e.to ?? '—'} · {e.operatorId}
                    </div>
                  </div>
                  <span className="code shrink-0 text-[12px] text-ink-3">{f.dateTime(e.ts)}</span>
                </li>
              )
            })}
          </ul>
        </div>
        <div className="panel lg:col-span-2">
          <div className="panel-head">
            <h3 className="panel-title">{t('overview.alerts')}</h3>
            <Link to="/alerts" className="link inline-flex items-center gap-1 text-[13px]">
              {t('overview.allAlerts')} <ArrowRight className="size-3.5 rtl:rotate-180" />
            </Link>
          </div>
          <ul className="divide-y divide-line">
            {topAlerts.map((a) => (
              <li key={a.id} className="flex items-start gap-3 px-4 py-2.5">
                <StatusBadge kind="severity" value={a.severity} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-medium">{t(`alertType.${a.type}`)}</div>
                  <div className="code text-[12px] text-ink-3">{a.lotId ?? a.productId}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  )
}
