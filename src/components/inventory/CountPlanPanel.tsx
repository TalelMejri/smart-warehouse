import { useState, type FormEvent } from 'react'
import { CalendarCheck, CheckCircle2, ChevronDown, ChevronUp, Footprints, Settings2, Scale } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { CountTrigger } from '@/models/types'
import { COUNT_LIMITS, MINUTES_PER_LOCATION, type CountPlan, type LocationRisk } from '@/rules/countPlan'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { useCan } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { StatusBadge } from '@/components/ui/StatusBadge'

const TRIGGER_STYLE: Record<CountTrigger, string> = {
  RECOUNT: 'bg-crit-100 text-crit',
  OVERDUE: 'bg-warn-100 text-warn',
  EXPIRY: 'bg-warn-100 text-warn',
  RISK: 'bg-green-50 text-green-700',
  RANDOM: 'bg-info-50 text-info',
  MANUAL: 'bg-canvas text-ink-2',
}

export function TriggerBadge({ trigger }: { trigger: CountTrigger | undefined }) {
  const { t } = useI18n()
  const v = trigger ?? 'MANUAL'
  return <span className={cn('chip whitespace-nowrap', TRIGGER_STYLE[v])}>{t(`trigger.${v}`)}</span>
}

/** Risk score as a number with a proportional bar (score 0–1). */
export function RiskScore({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1.5 w-9 overflow-hidden rounded-full bg-canvas" aria-hidden="true">
        <span className={cn('block h-full rounded-full', score >= 0.5 ? 'bg-crit-500' : score >= 0.3 ? 'bg-warn' : 'bg-green')} style={{ width: `${Math.round(score * 100)}%` }} />
      </span>
      <span className="num text-[13px] font-semibold">{score.toFixed(2)}</span>
    </span>
  )
}

/** Today's risk-based count plan: what to count, why, in walking order. */
export function CountPlanPanel({ plan, selected, onSelect }: { plan: CountPlan; selected: string; onSelect: (lotId: string) => void }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const can = useCan()
  const [showAll, setShowAll] = useState(false)
  const [editing, setEditing] = useState(false)

  const planned = plan.tasks.length + plan.done.length
  const left = plan.tasks.length
  const pctDone = planned ? (plan.done.length / planned) * 100 : 100
  const name = (r: LocationRisk) => wh.product(r.lot.productId)?.name ?? r.lot.productId

  return (
    <section className="panel min-w-0 self-start">
      <div className="panel-head flex-wrap gap-2">
        <h3 className="panel-title flex items-center gap-2">
          <CalendarCheck className="size-4 text-brand" />
          {t('plan.title')}
        </h3>
        <span className="num text-[13px] text-ink-2">
          {t('plan.progress', { done: plan.done.length, total: planned })}
          {left > 0 && <> · {t('plan.timeLeft', { min: left * MINUTES_PER_LOCATION })}</>}
        </span>
      </div>
      <div className="px-4 pt-3">
        <div className="h-2 overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={Math.round(pctDone)} aria-valuemin={0} aria-valuemax={100} aria-label={t('plan.title')}>
          <div className="h-full rounded-full bg-green transition-[width]" style={{ width: `${pctDone}%` }} />
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[12.5px] text-ink-3">
          <Footprints className="mt-0.5 size-3.5 shrink-0" />
          {t('plan.howTo', { n: plan.capacity })}
        </p>
      </div>

      {plan.tasks.length > 0 && (
        /* Phones: one tappable card per location (the table needs a wide screen). */
        <ol className="mt-3 space-y-2 px-3 sm:hidden">
          {plan.tasks.map((r, i) => (
            <li key={r.lot.id}>
              <button
                onClick={() => onSelect(r.lot.id)}
                className={cn('flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-start', selected === r.lot.id ? 'border-brand bg-brand-50' : 'border-line hover:bg-canvas')}
              >
                <span className="num flex size-7 shrink-0 items-center justify-center rounded-full bg-canvas text-[12px] font-semibold text-ink-2">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="code block text-[14px] font-semibold">{r.location}</span>
                  <span className="block truncate text-[12.5px] text-ink-3">
                    <span className="code">{r.lot.id}</span> · {name(r)}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <TriggerBadge trigger={r.trigger} />
                  <RiskScore score={r.score} />
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {plan.tasks.length > 0 ? (
        <div className="mt-2 overflow-x-auto max-sm:hidden">
          <table className="table">
            <thead>
              <tr>
                <th className="w-8">#</th>
                <th>{t('field.location')}</th>
                <th>{t('field.lot')}</th>
                <th>{t('plan.why')}</th>
                <th>{t('plan.risk')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {plan.tasks.map((r, i) => (
                <tr key={r.lot.id} className={cn('cursor-pointer', selected === r.lot.id && 'bg-brand-50')} onClick={() => onSelect(r.lot.id)}>
                  <td className="num text-ink-3">{i + 1}</td>
                  <td className="code text-[12.5px] font-semibold whitespace-nowrap">{r.location}</td>
                  <td className="max-w-[160px]">
                    <span className="code text-[12.5px]">{r.lot.id}</span>
                    <span className="block truncate text-[12px] text-ink-3">{name(r)}</span>
                  </td>
                  <td>
                    <TriggerBadge trigger={r.trigger} />
                  </td>
                  <td>
                    <RiskScore score={r.score} />
                  </td>
                  <td className="text-end">
                    <Button size="sm" variant={selected === r.lot.id ? 'green' : 'secondary'} onClick={(e) => (e.stopPropagation(), onSelect(r.lot.id))}>
                      {t('plan.count')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="m-4 flex items-center gap-2 rounded-sm bg-green-50 px-3 py-2.5 text-[13.5px] text-green-700">
          <CheckCircle2 className="size-4" />
          {plan.done.length ? t('plan.allDone') : t('plan.nothing')}
        </p>
      )}

      {plan.awaiting.length > 0 && (
        <div className="border-t border-line px-4 py-3">
          <h4 className="mb-1.5 flex items-center gap-1.5 text-[13px] font-semibold text-warn">
            <Scale className="size-4" />
            {can('adjust') ? t('plan.awaitingYou', { n: plan.awaiting.length }) : t('plan.awaiting', { n: plan.awaiting.length })}
          </h4>
          <ul className="space-y-1">
            {plan.awaiting.map((r) => (
              <li key={r.lot.id}>
                <button className={cn('flex w-full items-center gap-2 rounded-sm px-2 py-1 text-start text-[13px] hover:bg-canvas', selected === r.lot.id && 'bg-warn-50')} onClick={() => onSelect(r.lot.id)}>
                  <span className="code font-semibold">{r.location}</span>
                  <span className="code">{r.lot.id}</span>
                  <span className="truncate text-ink-3">{name(r)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {plan.done.length > 0 && (
        <div className="border-t border-line px-4 py-3">
          <h4 className="mb-1.5 text-[13px] font-semibold text-ink-2">{t('plan.doneToday', { n: plan.done.length })}</h4>
          <ul className="flex flex-wrap gap-1.5">
            {plan.done.map((d) => (
              <li key={d.count.id} className="flex items-center gap-1.5 rounded-sm border border-line px-2 py-1 text-[12.5px]">
                <span className="code">{d.location ?? d.count.lotId}</span>
                <StatusBadge kind="count" value={d.count.status} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-[12.5px] text-ink-2">
        <span>
          {t('plan.coverage', { days: plan.maxDays })}: <b className={cn('num', plan.overdue ? 'text-warn' : 'text-green-700')}>{Math.floor(plan.coverage)} %</b>
        </span>
        {plan.overdue > 0 && <span className="text-warn">{t('plan.overdue', { n: plan.overdue })}</span>}
        <span className="ms-auto flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setShowAll(!showAll)}>
            {showAll ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            {t('plan.ranking', { n: plan.ranking.length })}
          </Button>
          {can('settings') && (
            <Button variant="ghost" size="sm" aria-expanded={editing} onClick={() => setEditing(!editing)}>
              <Settings2 className="size-4" /> {t('plan.settings')}
            </Button>
          )}
        </span>
      </div>

      {editing && <PlanSettings onDone={() => setEditing(false)} />}

      {showAll && (
        <div className="max-h-[420px] overflow-auto border-t border-line">
          <table className="table">
            <thead>
              <tr>
                <th>{t('field.location')}</th>
                <th>{t('field.lot')}</th>
                <th>{t('plan.risk')}</th>
                <th>{t('plan.lastCheck')}</th>
                <th>{t('plan.flags')}</th>
              </tr>
            </thead>
            <tbody>
              {plan.ranking.map((r) => (
                <tr key={r.lot.id} className={cn('cursor-pointer', selected === r.lot.id && 'bg-brand-50')} onClick={() => onSelect(r.lot.id)}>
                  <td className="code text-[12.5px] whitespace-nowrap">{r.location}</td>
                  <td className="code text-[12.5px] whitespace-nowrap">{r.lot.id}</td>
                  <td>
                    <RiskScore score={r.score} />
                  </td>
                  <td className="num text-[12.5px] whitespace-nowrap text-ink-2">{t('common.days', { n: r.details.daysSinceCheck })}</td>
                  <td className="space-x-1">
                    {r.triggers.map((tr) => <TriggerBadge key={tr} trigger={tr} />)}
                    {r.awaitingAdjustment && <span className="chip bg-warn-100 text-warn">{t('plan.toAdjust')}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/** Supervisor settings of the plan: locations per day and maximum interval between two verifications. */
function PlanSettings({ onDone }: { onDone: () => void }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const ops = useOps()
  const operatorId = useUiStore((s) => s.operatorId)
  const plan = wh.countPlan
  const [perDay, setPerDay] = useState(String(plan.capacity))
  const [maxDays, setMaxDays] = useState(String(plan.maxDays))

  function save(e: FormEvent) {
    e.preventDefault()
    const r = ops.report(wh.updateSettings({ countPerDay: Number(perDay), countMaxDays: Number(maxDays) }, operatorId))
    if (r.ok) onDone()
  }

  return (
    <form className="grid gap-3 border-t border-line bg-canvas/60 px-4 py-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" noValidate onSubmit={save}>
      <div>
        <Label htmlFor="pl-n">{t('plan.perDay')}</Label>
        <Input id="pl-n" type="number" min={COUNT_LIMITS.perDay[0]} max={COUNT_LIMITS.perDay[1]} value={perDay} onChange={(e) => setPerDay(e.target.value)} className="num" />
      </div>
      <div>
        <Label htmlFor="pl-d">{t('plan.maxDays')}</Label>
        <Input id="pl-d" type="number" min={COUNT_LIMITS.maxDays[0]} max={COUNT_LIMITS.maxDays[1]} value={maxDays} onChange={(e) => setMaxDays(e.target.value)} className="num" />
      </div>
      <Button type="submit">{t('common.save')}</Button>
      <p className="hint sm:col-span-3">{t('plan.settingsHint', { min: Number(perDay) * MINUTES_PER_LOCATION || 0 })}</p>
    </form>
  )
}
