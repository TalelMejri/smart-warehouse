import { useState, type FormEvent } from 'react'
import { CheckCircle2, EyeOff, Hash, Info, OctagonAlert, Scale, Sigma, UserRoundX } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { AdjustCause, CountTrigger } from '@/models/types'
import { ADJUST_CAUSES, useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { useFormat } from '@/hooks/useFormat'
import { useCan } from '@/hooks/useAuth'
import { RISK_FACTORS, RISK_WEIGHTS, openDiscrepancies, type LocationRisk } from '@/rules/countPlan'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { LotSelect } from './LotSelect'
import { CountPlanPanel, RiskScore, TriggerBadge } from './CountPlanPanel'

interface Outcome {
  lotId: string
  code: string
  digital: number
  physical: number
  diff: number
}

/**
 * Count & adjust: today's risk-based count plan, blind count (the system quantity is shown only after the
 * count is recorded), recount by a second operator, and supervisor adjustment with a root cause.
 */
export function CountForm({ lotId: initialLot }: { lotId?: string }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const ops = useOps()
  const [lotId, setLotId] = useState(initialLot ?? '')
  const [physical, setPhysical] = useState('')
  const [err, setErr] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  const plan = wh.countPlan
  const lot = wh.lot(lotId)
  const product = wh.product(lot?.productId)
  const unit = product?.unit
  const risk = plan.ranking.find((r) => r.lot.id === lotId)
  const open = lotId ? openDiscrepancies(wh.state.counts, lotId) : []
  const trigger: CountTrigger = open.length ? 'RECOUNT' : (plan.tasks.find((x) => x.lot.id === lotId)?.trigger ?? 'MANUAL')
  const mustRecountByOther = open.length === 1 && open[0].operatorId === operatorId
  const awaiting = open.length >= 2

  function selectLot(id: string) {
    setLotId(id)
    setPhysical('')
    setErr('')
    setOutcome(null)
    // Single-column layout (phones, tablets): bring the count form into view.
    if (id && window.matchMedia('(max-width: 1279px)').matches)
      requestAnimationFrame(() => document.getElementById('count-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  function count(e: FormEvent) {
    e.preventDefault()
    setErr('')
    if (!lotId) return setErr(t('common.selectLot'))
    if (physical.trim() === '') return setErr(t('ops.invalidQuantity'))
    const r = ops.report(wh.cycleCount(lotId, Number(physical), operatorId))
    if (!r.ok || !r.data) return setErr(ops.message(r))
    setOutcome({ lotId, code: r.code, digital: r.data.digital, physical: Number(physical), diff: r.data.diff })
    setPhysical('')
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <CountPlanPanel plan={plan} selected={lotId} onSelect={selectLot} />

        <div className="min-w-0 space-y-4">
          <form id="count-form" className="panel grid scroll-mt-20 gap-3 p-4" noValidate onSubmit={count}>
            <h3 className="panel-title flex items-center gap-2">
              <Hash className="size-4 text-brand" />
              {t('count.title')}
            </h3>
            <LotSelect id="ct-lot" value={lotId} onChange={selectLot} placeholder={t('count.pickLot')} />
            {lot && (
              <>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-sm bg-canvas px-3 py-2 text-[13px]">
                  <span className="code font-semibold">{wh.location(lot) ?? t('common.noLocation')}</span>
                  <span className="min-w-0 truncate text-ink-2">{product?.name}</span>
                  <span className="ms-auto">
                    <TriggerBadge trigger={trigger} />
                  </span>
                </div>
                {awaiting ? (
                  <p className="flex items-start gap-2 rounded-sm bg-warn-50 px-3 py-2 text-[13px] text-warn">
                    <Scale className="mt-0.5 size-4 shrink-0" />
                    {t('count.awaitingAdjustment')}
                  </p>
                ) : mustRecountByOther ? (
                  <p className="flex items-start gap-2 rounded-sm bg-crit-100 px-3 py-2 text-[13px] text-crit">
                    <UserRoundX className="mt-0.5 size-4 shrink-0" />
                    {t('count.otherOperator', { op: open[0].operatorId })}
                  </p>
                ) : (
                  <>
                    {open.length === 1 && (
                      <p className="flex items-start gap-2 rounded-sm bg-crit-100 px-3 py-2 text-[13px] text-crit">
                        <OctagonAlert className="mt-0.5 size-4 shrink-0" />
                        {t('count.recountNeeded', { op: open[0].operatorId })}
                      </p>
                    )}
                    <div>
                      <Label htmlFor="ct-phys">
                        {t('count.physical')} {unit ? `(${t(`unit.${unit}`)})` : ''}
                      </Label>
                      <Input id="ct-phys" value={physical} onChange={(e) => setPhysical(e.target.value)} type="number" min="0" step="any" inputMode="decimal" className="num text-[16px]" autoComplete="off" />
                      <p className="hint flex items-center gap-1.5">
                        <EyeOff className="size-3.5" />
                        {t('count.blindHint')}
                      </p>
                    </div>
                  </>
                )}
              </>
            )}
            {err && <p className="error-text" role="alert">{err}</p>}
            {!awaiting && !mustRecountByOther && (
              <div>
                <Button type="submit" disabled={!lot}>
                  <Hash className="size-4" /> {t('count.submit')}
                </Button>
              </div>
            )}
          </form>

          {outcome && outcome.lotId === lotId && <CountOutcome o={outcome} unit={unit} />}
          {lot && awaiting && <AdjustPanel lotId={lot.id} unit={unit} />}
          {risk && <WhyPanel risk={risk} />}
          {!lot && (
            <p className="panel flex items-start gap-2 p-4 text-[13px] text-ink-2">
              <Info className="mt-0.5 size-4 shrink-0 text-info" />
              {t('count.intro')}
            </p>
          )}
        </div>
      </div>

      <RecentCounts onSelect={selectLot} />
    </div>
  )
}

/** Result of the count just recorded (the system quantity is revealed only now). */
function CountOutcome({ o, unit }: { o: Outcome; unit?: string }) {
  const { t } = useI18n()
  const f = useFormat()
  const good = o.code === 'countMatch' || o.code === 'recountCleared'
  return (
    <div className={cn('panel border-s-4 p-4', good ? 'border-s-green' : 'border-s-crit')} role="status">
      <div className={cn('flex items-center gap-2 font-semibold', good ? 'text-green-700' : 'text-crit')}>
        {good ? <CheckCircle2 className="size-5" /> : <OctagonAlert className="size-5" />}
        {t(`count.result.${o.code}`)}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-[13px]">
        <div className="rounded-sm bg-canvas p-2">
          <dt className="text-ink-3">{t('count.digital')}</dt>
          <dd className="num text-[18px] font-semibold">{f.qty(o.digital, unit)}</dd>
        </div>
        <div className="rounded-sm bg-canvas p-2">
          <dt className="text-ink-3">{t('count.counted')}</dt>
          <dd className="num text-[18px] font-semibold">{f.qty(o.physical, unit)}</dd>
        </div>
        <div className="rounded-sm bg-canvas p-2">
          <dt className="text-ink-3">{t('count.diff')}</dt>
          <dd className={cn('num text-[18px] font-semibold', o.diff ? 'text-crit' : 'text-green-700')}>
            {o.diff > 0 ? '+' : ''}
            {f.num(o.diff, 3)}
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-[12.5px] text-ink-2">{t(`count.next.${o.code}`)}</p>
    </div>
  )
}

/** Factor-by-factor explanation of the risk score of a location. */
function WhyPanel({ risk }: { risk: LocationRisk }) {
  const { t } = useI18n()
  const f = useFormat()
  const d = risk.details
  const measured: Record<string, string> = {
    movement: t('why.m.movement', { n: d.moves }),
    discrepancy: d.pastCounts ? t('why.m.discrepancy', { n: d.discrepancies, of: d.pastCounts }) : t('why.m.noCount'),
    expiry: d.daysToExpiry === null ? t('why.m.noExpiry') : d.daysToExpiry < 0 ? t('why.m.expired', { n: -d.daysToExpiry }) : t('why.m.expiresIn', { n: d.daysToExpiry }),
    value: d.value === null ? t('why.m.noCost') : `${f.num(d.value, 0)} TND`,
    age: d.lastCheckKind === 'COUNT' ? t('why.m.sinceCount', { n: d.daysSinceCheck }) : t('why.m.sinceReceipt', { n: d.daysSinceCheck }),
  }
  return (
    <section className="panel">
      <div className="panel-head">
        <h3 className="panel-title flex items-center gap-2">
          <Sigma className="size-4 text-info" />
          {t('why.title', { loc: risk.location })}
        </h3>
        <RiskScore score={risk.score} />
      </div>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>{t('why.factor')}</th>
              <th>{t('why.measured')}</th>
              <th className="text-end whitespace-nowrap">{t('why.normalized')}</th>
              <th className="text-end whitespace-nowrap">{t('why.weight')}</th>
              <th className="text-end whitespace-nowrap">{t('why.points')}</th>
            </tr>
          </thead>
          <tbody>
            {RISK_FACTORS.map((k) => (
              <tr key={k}>
                <td className="font-medium">{t(`why.f.${k}`)}</td>
                <td className="text-[12.5px] text-ink-2">{measured[k]}</td>
                <td className="num text-end">{risk.factors[k].toFixed(2)}</td>
                <td className="num text-end text-ink-3">{Math.round(RISK_WEIGHTS[k] * 100)} %</td>
                <td className="num text-end font-semibold">{(RISK_WEIGHTS[k] * risk.factors[k]).toFixed(2)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-line-strong">
              <td colSpan={4} className="font-semibold">{t('why.total')}</td>
              <td className="num text-end font-semibold">{risk.score.toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {risk.triggers.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-2 text-[12.5px] text-ink-2">
          {t('why.mandatory')}
          {risk.triggers.map((tr) => <TriggerBadge key={tr} trigger={tr} />)}
        </p>
      )}
    </section>
  )
}

/** Supervisor adjustment of a discrepancy confirmed by two counts. */
function AdjustPanel({ lotId, unit }: { lotId: string; unit?: string }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const ops = useOps()
  const f = useFormat()
  const canAdjust = useCan()('adjust')
  const open = openDiscrepancies(wh.state.counts, lotId)
  const latest = open[open.length - 1]
  const [qty, setQty] = useState(latest ? String(latest.physicalQty) : '')
  const [cause, setCause] = useState<AdjustCause | ''>('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    setErr('')
    const r = ops.report(wh.adjustStock(lotId, qty.trim() === '' ? NaN : Number(qty), cause, note, operatorId))
    if (!r.ok) setErr(ops.message(r))
  }

  return (
    <form className="panel grid gap-3 border-s-4 border-s-warn p-4" noValidate onSubmit={submit}>
      <h3 className="panel-title flex items-center gap-2">
        <Scale className="size-4 text-warn" />
        {t('adjust.title')}
      </h3>
      <ul className="space-y-1 text-[13px]">
        {open.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="code">{c.id}</span>
            <span className="code text-ink-2">{c.operatorId}</span>
            <span className="text-ink-3">{f.dateTime(c.ts)}</span>
            <span className="num">
              {t('count.digital')} {f.num(c.digitalQty, 3)} → {f.num(c.physicalQty, 3)}
            </span>
            <span className="num font-semibold text-crit">
              {c.diff > 0 ? '+' : ''}
              {f.num(c.diff, 3)} {unit ? t(`unit.${unit}`) : ''}
            </span>
          </li>
        ))}
      </ul>
      {canAdjust ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ad-q">{t('adjust.newQty')}</Label>
              <Input id="ad-q" value={qty} onChange={(e) => setQty(e.target.value)} type="number" min="0" step="any" className="num" />
            </div>
            <div>
              <Label htmlFor="ad-c">{t('adjust.cause')} *</Label>
              <NativeSelect id="ad-c" value={cause} onChange={(e) => setCause(e.target.value as AdjustCause | '')}>
                <NativeSelectOption value="">{t('adjust.chooseCause')}</NativeSelectOption>
                {ADJUST_CAUSES.map((c) => (
                  <NativeSelectOption key={c} value={c}>{t(`sys.cause.${c}`)}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          </div>
          <div>
            <Label htmlFor="ad-r">{cause === 'OTHER' ? `${t('adjust.note')} *` : t('adjust.note')}</Label>
            <Textarea id="ad-r" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('adjust.notePh')} />
          </div>
          <p className="text-[12.5px] text-ink-3">{t('adjust.rule')}</p>
          {err && <p className="error-text" role="alert">{err}</p>}
          <div>
            <Button variant="warn" type="submit">
              <Scale className="size-4" /> {t('adjust.submit')}
            </Button>
          </div>
        </>
      ) : (
        <p className="text-[13px] text-ink-2">{t('adjust.waitSupervisor')}</p>
      )}
    </form>
  )
}

function RecentCounts({ onSelect }: { onSelect: (lotId: string) => void }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const counts = [...wh.state.counts].sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, 12)
  return (
    <section className="panel min-w-0">
      <div className="panel-head">
        <h3 className="panel-title">{t('count.recent')}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>{t('count.id')}</th>
              <th>{t('count.date')}</th>
              <th>{t('field.location')}</th>
              <th>{t('field.lot')}</th>
              <th>{t('common.operator')}</th>
              <th>{t('plan.why')}</th>
              <th className="text-end">{t('count.digital')}</th>
              <th className="text-end">{t('count.counted')}</th>
              <th className="text-end">{t('count.diff')}</th>
              <th>{t('field.status')}</th>
              <th>{t('adjust.cause')}</th>
            </tr>
          </thead>
          <tbody>
            {counts.map((c) => (
              <tr key={c.id}>
                <td className="code text-[12.5px]">{c.id}</td>
                <td className="num text-[12.5px] whitespace-nowrap">{f.dateTime(c.ts)}</td>
                <td className="code text-[12.5px]">{c.location ?? '—'}</td>
                <td>
                  <button className="code link" onClick={() => onSelect(c.lotId)}>{c.lotId}</button>
                </td>
                <td className="code text-[12.5px]">{c.operatorId}</td>
                <td>
                  <TriggerBadge trigger={c.trigger} />
                </td>
                <td className="num text-end">{f.num(c.digitalQty, 3)}</td>
                <td className="num text-end">{f.num(c.physicalQty, 3)}</td>
                <td className={cn('num text-end', c.diff !== 0 && 'font-semibold text-crit')}>
                  {c.diff > 0 ? '+' : ''}
                  {f.num(c.diff, 3)}
                </td>
                <td>
                  <StatusBadge kind="count" value={c.status} />
                </td>
                <td className="text-[12.5px] text-ink-2">{c.cause ? t(`sys.cause.${c.cause}`) : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
