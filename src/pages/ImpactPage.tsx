import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  CalendarCheck, CheckCircle2, CircleAlert, ClipboardCheck, Crosshair, Hourglass, ListOrdered, OctagonX, ScanSearch, ShieldCheck, Timer,
  Loader, TriangleAlert, Users, type LucideIcon,
} from 'lucide-react'
import { useI18n } from '@/i18n'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/hooks/useFormat'
import { useEmployees, watchEmployees } from '@/services/employees'
import {
  fifoAdherence, hitRates, median, openDiscrepancies, operatorActivity, qcCompliance, qcLeadTimes, recordAccuracy, rootCauses, stockAtRisk,
  weeklyCounts, type SelectionGroup,
} from '@/rules/performance'
import { traceabilityCompleteness } from '@/rules/kpi'
import { STATUS_COLOR } from '@/components/charts/setup'
import AppChart from '@/components/charts/AppChart'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/PageHeader'
import { EmptyState } from '@/components/ui/EmptyState'

const PERIODS = [30, 90, 365] as const
type Tone = 'good' | 'warn' | 'crit' | 'progress' | 'neutral'

/** Supervisor dashboard: every value comes from the records of the database, over the selected period. */
export default function ImpactPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const [days, setDays] = useState<(typeof PERIODS)[number]>(90)
  const employees = useEmployees((s) => s.list)
  useEffect(() => watchEmployees(), [])

  const today = wh.today
  const { counts } = wh.state
  const m = useMemo(() => {
    const leads = qcLeadTimes(wh.events, today, days)
    return {
      accuracy: recordAccuracy(counts, today, days),
      hits: hitRates(counts, today, days),
      causes: rootCauses(counts, today, days),
      weekly: weeklyCounts(counts, today, 12),
      qcLead: median(leads),
      qcDecisions: leads.length,
      qc: qcCompliance(wh.lots, wh.events, today, days),
      fifo: fifoAdherence(wh.events, today, days),
      disc: openDiscrepancies(wh.alerts),
      risk: stockAtRisk(wh.lots, wh.products, today, wh.settings.expiryWarningDays),
      trace: traceabilityCompleteness(wh.lots, wh.events),
      team: operatorActivity(wh.events, today, days),
    }
  }, [wh, counts, today, days])
  const plan = wh.countPlan
  const pendingQc = wh.onHand.filter((l) => l.qcStatus === 'PENDING_QC')
  const qcOverdue = pendingQc.filter((l) => (Date.now() - new Date(l.receivedAt).getTime()) / 3_600_000 > wh.settings.pendingQcMaxHours).length
  const tnd = (v: number) => `${f.num(v, 0)} TND`
  const nameOf = (code: string) => employees.find((e) => e.code === code)?.name

  const atLeast = (v: number | null, good: number, warn: number): Tone => (v === null ? 'neutral' : v >= good ? 'good' : v >= warn ? 'warn' : 'crit')

  return (
    <>
      <PageHeader title={t('impact.title')} subtitle={t('impact.subtitle')}>
        <div className="inline-flex rounded-sm border border-line-strong bg-surface p-0.5" role="group" aria-label={t('impact.period')}>
          {PERIODS.map((p) => (
            <button
              key={p}
              className={cn('rounded-xs px-3 py-1.5 text-[13px] font-medium', p === days ? 'bg-forest text-white' : 'text-ink-2 hover:bg-canvas')}
              aria-pressed={p === days}
              onClick={() => setDays(p)}
            >
              {t('impact.lastDays', { n: p })}
            </button>
          ))}
        </div>
      </PageHeader>

      {/* ------------------------------------------------------------ headline KPIs */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={Crosshair}
          name={t('impact.k.accuracy')}
          value={f.pct(m.accuracy.pct, 0)}
          target="≥ 95 %"
          tone={atLeast(m.accuracy.pct, 95, 85)}
          detail={m.accuracy.counted ? t('impact.k.accuracyD', { ok: m.accuracy.counted - m.accuracy.wrong, n: m.accuracy.counted }) : t('impact.noCounts')}
          to="/inventory?tab=count"
        />
        <Kpi
          icon={CalendarCheck}
          name={t('impact.k.coverage', { days: plan.maxDays })}
          value={f.pct(plan.coverage, 0)}
          target="100 %"
          tone={plan.overdue ? 'warn' : 'good'}
          detail={plan.overdue ? t('impact.k.coverageD', { n: plan.overdue }) : t('impact.k.coverageOk')}
          to="/inventory?tab=count"
        />
        <Kpi
          icon={ScanSearch}
          name={t('impact.k.plan')}
          value={`${plan.done.length} / ${plan.tasks.length + plan.done.length}`}
          target={t('impact.k.planT', { n: plan.capacity })}
          tone={plan.tasks.length ? 'progress' : 'good'}
          detail={plan.tasks.some((x) => x.trigger === 'RECOUNT') ? t('impact.k.planRecount') : t('impact.k.planD')}
          to="/inventory?tab=count"
        />
        <Kpi
          icon={CircleAlert}
          name={t('impact.k.discrepancies')}
          value={f.num(m.disc.open, 0)}
          target={t('impact.k.discrepanciesT')}
          tone={m.disc.overWeek ? 'crit' : m.disc.open ? 'warn' : 'good'}
          detail={m.disc.oldestDays === null ? t('impact.none') : t('impact.k.oldest', { n: f.num(m.disc.oldestDays, 0) })}
          to="/alerts"
        />
        <Kpi
          icon={Timer}
          name={t('impact.k.qcLead')}
          value={m.qcLead === null ? '—' : `${f.num(m.qcLead, 1)} h`}
          target={`≤ ${wh.settings.pendingQcMaxHours} h`}
          tone={m.qcLead === null ? 'neutral' : m.qcLead <= wh.settings.pendingQcMaxHours && !qcOverdue ? 'good' : 'warn'}
          detail={t('impact.k.qcLeadD', { n: m.qcDecisions, p: pendingQc.length, o: qcOverdue })}
          to="/quality"
        />
        <Kpi
          icon={ShieldCheck}
          name={t('impact.k.qcCompliance')}
          value={f.pct(m.qc.pct, 0)}
          target="100 %"
          tone={m.qc.pct === null ? 'neutral' : m.qc.pct === 100 ? 'good' : 'crit'}
          detail={t('impact.k.qcComplianceD', { ok: m.qc.ok, n: m.qc.exits })}
          to="/audit"
        />
        <Kpi
          icon={ListOrdered}
          name={t('impact.k.fifo')}
          value={f.pct(m.fifo.pct, 0)}
          target="≥ 95 %"
          tone={atLeast(m.fifo.pct, 95, 85)}
          detail={t('impact.k.fifoD', { o: m.fifo.overrides, n: m.fifo.exits })}
          to="/audit"
        />
        <Kpi
          icon={OctagonX}
          name={t('impact.k.expired')}
          value={f.num(m.risk.expired.length, 0)}
          target="0"
          tone={m.risk.expired.length ? 'crit' : 'good'}
          detail={t('impact.k.expiredD', { v: tnd(m.risk.expiredValue) })}
          to="/alerts"
        />
      </section>

      {/* ------------------------------------------------------------ cycle counting */}
      <h3 className="mt-7 mb-2 text-[16px] font-semibold">{t('impact.counting')}</h3>
      <section className="grid gap-4 xl:grid-cols-3">
        <Panel icon={ClipboardCheck} title={t('impact.weekly')} note={t('impact.weeklyNote')}>
          <AppChart
            type="bar"
            stacked
            height={220}
            summary={t('impact.weekly')}
            labels={m.weekly.map((_, i) => (i === m.weekly.length - 1 ? t('impact.thisWeek') : t('impact.weeksAgo', { n: m.weekly.length - 1 - i })))}
            datasets={[
              { label: t('impact.recordOk'), data: m.weekly.map((w) => w.ok), color: STATUS_COLOR.OK },
              { label: t('impact.recordWrong'), data: m.weekly.map((w) => w.wrong), color: STATUS_COLOR.CRITICAL },
            ]}
          />
        </Panel>

        <Panel icon={Crosshair} title={t('impact.hitRate')} note={t('impact.hitRateNote')}>
          <table className="table">
            <thead>
              <tr>
                <th>{t('impact.selection')}</th>
                <th className="text-end">{t('impact.counted')}</th>
                <th className="text-end">{t('impact.errorsFound')}</th>
                <th className="text-end whitespace-nowrap">{t('impact.hit')}</th>
              </tr>
            </thead>
            <tbody>
              {(['targeted', 'random', 'manual'] as SelectionGroup[]).map((g) => (
                <tr key={g}>
                  <td>{t(`impact.group.${g}`)}</td>
                  <td className="num text-end">{m.hits[g].counted}</td>
                  <td className="num text-end">{m.hits[g].found}</td>
                  <td className="num text-end font-semibold whitespace-nowrap">{f.pct(m.hits[g].pct, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel icon={TriangleAlert} title={t('impact.causes')} note={t('impact.causesNote')}>
          {m.causes.length ? (
            <>
              <AppChart
                type="bar"
                horizontal
                height={Math.max(120, m.causes.length * 38 + 30)}
                summary={t('impact.causes')}
                labels={m.causes.map((c) => t(`sys.cause.${c.cause}`))}
                datasets={[{ label: t('impact.adjustments'), data: m.causes.map((c) => c.n), color: '#3a74a8' }]}
              />
              <p className="px-1 pt-2 text-[12.5px] text-ink-2">
                {t('impact.paretoTop', { cause: t(`sys.cause.${m.causes[0].cause}`), pct: f.num((m.causes[0].n / m.causes.reduce((s, c) => s + c.n, 0)) * 100, 0) })}
              </p>
            </>
          ) : (
            <EmptyState title={t('impact.noCauses')} />
          )}
        </Panel>
      </section>

      {/* ------------------------------------------------------------ stock at risk & team */}
      <section className="mt-7 grid gap-4 xl:grid-cols-[1fr_1.3fr]">
        <Panel icon={Hourglass} title={t('impact.atRisk')} note={t('impact.atRiskNote', { d: wh.settings.expiryWarningDays })}>
          <dl className="mb-3 grid grid-cols-3 gap-2 text-[13px]">
            <Figure label={t('impact.stockValue')} value={tnd(m.risk.stockValue)} />
            <Figure label={t('impact.expiredValue')} value={tnd(m.risk.expiredValue)} tone={m.risk.expiredValue ? 'crit' : undefined} />
            <Figure label={t('impact.expiringValue')} value={tnd(m.risk.expiringValue)} tone={m.risk.expiringValue ? 'warn' : undefined} />
          </dl>
          <div className="max-h-[260px] overflow-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('field.lot')}</th>
                  <th>{t('field.product')}</th>
                  <th>{t('field.expiry')}</th>
                  <th className="text-end">{t('field.quantity')}</th>
                </tr>
              </thead>
              <tbody>
                {[...m.risk.expired, ...m.risk.expiring].map((l) => {
                  const p = wh.product(l.productId)
                  const isExp = m.risk.expired.includes(l)
                  return (
                    <tr key={l.id}>
                      <td>
                        <Link to={`/lots/${l.id}`} className="code link whitespace-nowrap">{l.id}</Link>
                      </td>
                      <td className="max-w-[200px] truncate text-[13px]">{p?.name}</td>
                      <td className={cn('num text-[13px] whitespace-nowrap', isExp ? 'font-semibold text-crit' : 'text-warn')}>{f.date(l.expiryDate)}</td>
                      <td className="num text-end text-[13px] whitespace-nowrap">{f.qty(l.quantity, p)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel icon={Users} title={t('impact.team')} note={t('impact.teamNote')}>
          {m.team.length ? (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('common.operator')}</th>
                    <th className="text-end">{t('impact.t.movements')}</th>
                    <th className="text-end">{t('impact.t.qc')}</th>
                    <th className="text-end">{t('impact.t.counts')}</th>
                    <th className="text-end">{t('impact.t.blocked')}</th>
                    <th className="text-end">{t('impact.t.overrides')}</th>
                  </tr>
                </thead>
                <tbody>
                  {m.team.map((a) => (
                    <tr key={a.operatorId}>
                      <td>
                        <span className="code text-[12.5px] font-semibold">{a.operatorId}</span>
                        {nameOf(a.operatorId) && <span className="ms-2 text-[12.5px] text-ink-3">{nameOf(a.operatorId)}</span>}
                      </td>
                      <td className="num text-end">{a.movements}</td>
                      <td className="num text-end">{a.qcDecisions}</td>
                      <td className="num text-end">{a.counts}</td>
                      <td className={cn('num text-end', a.blocked > 0 && 'font-semibold text-crit')}>{a.blocked}</td>
                      <td className={cn('num text-end', a.overrides > 0 && 'font-semibold text-warn')}>{a.overrides}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title={t('impact.noActivity')} />
          )}
        </Panel>
      </section>

      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-ink-3">
        <span>{t('impact.traceability', { pct: f.pct(m.trace, 0) })}</span>
        <span>{t('impact.sourceNote')}</span>
        <Button asChild variant="link" size="sm" className="px-0">
          <Link to="/audit">{t('impact.openAudit')}</Link>
        </Button>
      </p>
    </>
  )
}

const TONE: Record<Tone, { cls: string; icon: LucideIcon; key: string }> = {
  good: { cls: 'text-green-700', icon: CheckCircle2, key: 'impact.tone.good' },
  warn: { cls: 'text-warn', icon: TriangleAlert, key: 'impact.tone.warn' },
  crit: { cls: 'text-crit', icon: OctagonX, key: 'impact.tone.crit' },
  progress: { cls: 'text-info', icon: Loader, key: 'impact.tone.progress' },
  neutral: { cls: 'text-ink-3', icon: CircleAlert, key: 'impact.tone.neutral' },
}

/** KPI card: value, target and a status shown with icon + label (never color alone). */
function Kpi({ icon: Icon, name, value, target, tone, detail, to }: { icon: LucideIcon; name: string; value: string; target: string; tone: Tone; detail: string; to: string }) {
  const { t } = useI18n()
  const s = TONE[tone]
  return (
    <Link to={to} className="panel group flex flex-col gap-1 px-4 py-3.5 hover:border-brand">
      <div className="flex items-start gap-2 text-[13px] text-ink-2">
        <Icon className="mt-px size-4 shrink-0 text-brand" />
        <span className="leading-tight">{name}</span>
      </div>
      <div className="num text-[28px] leading-9 font-semibold text-ink">{value}</div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <span className={cn('inline-flex items-center gap-1 font-medium', s.cls)}>
          <s.icon className="size-3.5" />
          {t(s.key)}
        </span>
        <span className="text-ink-3">
          {t('impact.target')}: <b className="font-medium text-ink-2">{target}</b>
        </span>
      </div>
      <p className="border-t border-line pt-1.5 text-[12px] text-ink-3">{detail}</p>
    </Link>
  )
}

function Panel({ icon: Icon, title, note, children }: { icon: LucideIcon; title: string; note?: string; children: ReactNode }) {
  return (
    <section className="panel flex flex-col">
      <div className="panel-head">
        <h3 className="panel-title flex items-center gap-2">
          <Icon className="size-4 text-info" />
          {title}
        </h3>
      </div>
      <div className="panel-body flex-1">{children}</div>
      {note && <p className="border-t border-line px-4 py-2 text-[12px] text-ink-3">{note}</p>}
    </section>
  )
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: 'crit' | 'warn' }) {
  return (
    <div className="rounded-sm bg-canvas p-2">
      <dt className="text-[12px] text-ink-3">{label}</dt>
      <dd className={cn('num text-[16px] font-semibold', tone === 'crit' && 'text-crit', tone === 'warn' && 'text-warn')}>{value}</dd>
    </div>
  )
}
