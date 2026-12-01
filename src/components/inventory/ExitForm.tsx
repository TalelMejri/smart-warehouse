import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Truck, Undo2, Trash2, ListOrdered, type LucideIcon } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { BlockReason, ExitType, Lot } from '@/models/types'
import { useCan, useRole } from '@/hooks/useAuth'
import { can, canOpen } from '@/auth/roles'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { useFormat } from '@/hooks/useFormat'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LotSelect } from './LotSelect'
import { GateResult } from './GateResult'

type Outcome =
  | { tone: 'blocked'; lot: string; status: string; reasons: BlockReason[] }
  | { tone: 'approved'; lot: string; qty: string; type: ExitType }
  | { tone: 'warning'; lot: string; recommended: string; older: string[] }

const TYPES: { id: ExitType; icon: LucideIcon }[] = [
  { id: 'DISPATCH', icon: Truck },
  { id: 'RETURN_TO_SUPPLIER', icon: Undo2 },
  { id: 'SCRAP', icon: Trash2 },
]

/** Stock exits: customer dispatch (QC gate + FIFO), return to supplier, scrap. */
export function ExitForm({ lotId: initialLotId, productId }: { lotId?: string; productId?: string }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const ops = useOps()
  const f = useFormat()
  const allowed = useCan()
  const role = useRole()
  // Shipping dispatches; storekeepers return or scrap blocked lots; the supervisor can do both.
  const types = TYPES.filter((ty) => allowed(ty.id === 'DISPATCH' ? 'dispatch' : 'returnScrap'))

  const [lotId, setLotId] = useState(() => initialLotId ?? (productId ? (wh.plan(productId, 0, 'DISPATCH').oldestLotId ?? '') : ''))
  const [type, setType] = useState<ExitType>(() => types[0]?.id ?? 'DISPATCH')
  const lotFilter = (l: Lot) =>
    type === 'DISPATCH' ? wh.product(l.productId)?.category === 'FINISHED' : l.qcStatus === 'REJECTED' || l.qcStatus === 'EXPIRED'
  const [quantity, setQuantity] = useState(() => String(wh.lot(lotId)?.quantity ?? ''))
  const [reference, setReference] = useState('SO-2026-0201')
  const [reason, setReason] = useState('')
  const [override, setOverride] = useState('')
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [err, setErr] = useState('')
  const lot = wh.lot(lotId)

  function selectLot(id: string) {
    setLotId(id)
    setQuantity(String(wh.lot(id)?.quantity ?? ''))
    setOutcome(null)
    setErr('')
  }
  function selectType(ty: ExitType) {
    setType(ty)
    setOutcome(null)
  }

  function submit(overrideReason?: string) {
    setErr('')
    if (!lotId) return setErr(t('common.selectLot'))
    const qty = quantity.trim() === '' ? NaN : Number(quantity)
    const r = wh.exitStock({ lotId, quantity: qty, type, reference, reason, overrideReason }, operatorId)
    ops.report(r)
    if (r.code === 'dispatchBlocked') {
      setOutcome({ tone: 'blocked', lot: lotId, status: wh.lot(lotId)!.qcStatus, reasons: r.reasons ?? [] })
    } else if (r.code === 'fifoWarning') {
      setOutcome({ tone: 'warning', lot: lotId, recommended: r.data?.recommended ?? '', older: r.data?.olderLots ?? [] })
    } else if (r.ok) {
      setOutcome({ tone: 'approved', lot: lotId, qty: f.qty(qty, wh.product(wh.lot(lotId)?.productId)), type })
      setOverride('')
    } else setErr(ops.message(r))
  }
  function onSubmit(e: FormEvent) {
    e.preventDefault()
    submit()
  }

  const TypeIcon = TYPES.find((x) => x.id === type)!.icon

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
      <form className="panel grid gap-3 self-start p-4" noValidate onSubmit={onSubmit}>
        <div>
          <span className="label">{t('exit.type')}</span>
          <div className={cn('grid gap-2', types.length === 1 ? 'grid-cols-1' : types.length === 2 ? 'grid-cols-2' : 'grid-cols-3')}>
            {types.map((ty) => (
              <label
                key={ty.id}
                className={cn(
                  'flex cursor-pointer flex-col items-center gap-1 rounded-sm border px-2 py-2.5 text-center text-[13px]',
                  type === ty.id ? 'border-forest bg-green-50 font-medium' : 'border-line-strong',
                )}
              >
                <input type="radio" name="exit-type" checked={type === ty.id} onChange={() => selectType(ty.id)} value={ty.id} className="sr-only" />
                <ty.icon className="size-4" />
                {t(`exit.${ty.id}`)}
              </label>
            ))}
          </div>
        </div>
        <LotSelect id="ex-lot" value={lotId} onChange={selectLot} filter={lotFilter} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="ex-q">
              {t('field.quantity')} {lot && <span className="text-ink-3">({t('exit.max', { q: f.qty(lot.quantity, wh.product(lot.productId)) })})</span>}
            </Label>
            <Input id="ex-q" value={quantity} onChange={(e) => setQuantity(e.target.value)} type="number" min="0" step="any" className="num" />
          </div>
          <div>
            <Label htmlFor="ex-ref">{type === 'DISPATCH' ? t('field.soReference') : t('field.reference')}</Label>
            <Input id="ex-ref" value={reference} onChange={(e) => setReference(e.target.value)} className="code" />
          </div>
        </div>
        <div>
          <Label htmlFor="ex-reason">{type === 'SCRAP' ? t('field.reason') + ' *' : t('field.reasonOptional')}</Label>
          <Input id="ex-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <p className="text-[12.5px] text-ink-3">{t(`exit.rule.${type}`)}</p>
        {err && <p className="error-text" role="alert">{err}</p>}
        <div>
          <Button type="submit">
            <TypeIcon className="size-4" /> {t(`exit.submit.${type}`)}
          </Button>
        </div>
      </form>

      <div>
        {outcome?.tone === 'blocked' ? (
          <GateResult
            tone="blocked"
            title={t('gate.blocked')}
            text={outcome.reasons.includes('PENDING_QC') ? t('gate.qcRequired') : t('gate.notEligible')}
            rows={[
              { label: t('field.lot'), value: outcome.lot, code: true },
              { label: t('field.productId'), value: wh.lot(outcome.lot)?.productId ?? '', code: true },
              { label: t('field.qcStatus'), value: t(`qc.${outcome.status}`) },
              { label: t('gate.reasons'), value: outcome.reasons.map((r) => t(`block.${r}`)).join(' · ') },
              { label: t('gate.recommended'), value: t(`gate.action.${outcome.reasons[0]}`) },
            ]}
          >
            {outcome.reasons.includes('PENDING_QC') && canOpen(role, '/quality') && can(role, 'qcDecision') && (
              <Button asChild variant="secondary" size="sm">
                <Link to={`/quality?lot=${encodeURIComponent(outcome.lot)}`}>{t('quality.decide')}</Link>
              </Button>
            )}
          </GateResult>
        ) : outcome?.tone === 'warning' ? (
          <GateResult
            tone="warning"
            title={t('fifo.warningTitle')}
            text={t('fifo.warningText', { lot: outcome.lot, recommended: outcome.recommended })}
            rows={[{ label: t('fifo.olderAvailable'), value: outcome.older.join(', '), code: true }]}
          >
            <div className="flex flex-wrap items-end gap-2 pt-1">
              <Button variant="green" onClick={() => selectLot(outcome.recommended)}>
                <ListOrdered className="size-4" /> {t('fifo.useRecommended', { id: outcome.recommended })}
              </Button>
              <div className="min-w-52 flex-1">
                <Label htmlFor="ex-ovr">{t('fifo.overrideReason')}</Label>
                <Input id="ex-ovr" value={override} onChange={(e) => setOverride(e.target.value)} placeholder={t('fifo.overridePh')} />
              </div>
              <Button variant="warn" disabled={!override.trim()} onClick={() => submit(override)}>
                {t('fifo.override')}
              </Button>
            </div>
          </GateResult>
        ) : outcome?.tone === 'approved' ? (
          <GateResult
            tone="approved"
            title={outcome.type === 'DISPATCH' ? t('gate.approved') : t(`exit.done.${outcome.type}`)}
            text={outcome.type === 'DISPATCH' ? t('gate.approvedText') : undefined}
            rows={[
              { label: t('field.lot'), value: outcome.lot, code: true },
              { label: t('field.quantity'), value: outcome.qty },
              { label: t('field.remaining'), value: f.qty(wh.lot(outcome.lot)?.quantity, wh.product(wh.lot(outcome.lot)?.productId)) },
            ]}
          />
        ) : (
          <div className="panel p-5 text-[13.5px] text-ink-2">
            <div className="mb-1 font-medium text-ink">{t('exit.gateTitle')}</div>
            {t('exit.gateText')}
          </div>
        )}
      </div>
    </div>
  )
}
