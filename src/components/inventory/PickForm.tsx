import { useState } from 'react'
import { Link } from 'react-router'
import { ClipboardList, Factory, ListOrdered } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { useFormat } from '@/hooks/useFormat'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { FifoTable } from './FifoTable'
import { GateResult } from './GateResult'

/** Production picking with FIFO recommendation, manual lot choice, FIFO warning and staging → supply. */
export function PickForm({ productId: initialProduct }: { productId?: string }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const ops = useOps()
  const f = useFormat()

  const [productId, setProductId] = useState(() => (initialProduct && wh.product(initialProduct)?.category !== 'FINISHED' ? initialProduct : ''))
  const [qty, setQty] = useState('')
  const [reference, setReference] = useState('MO-2026-0420')
  const [chosenLot, setChosenLot] = useState<string | null>(null)
  const [fifoWarn, setFifoWarn] = useState<{ lot: string; recommended: string; older: string[] } | null>(null)
  const [override, setOverride] = useState('')
  const [blocked, setBlocked] = useState<{ lot: string; reasons: string[] } | null>(null)
  const [err, setErr] = useState('')

  const pickable = wh.products.filter((p) => p.category !== 'FINISHED')
  const product = wh.product(productId)
  const plan = wh.plan(productId, Number(qty) || 0, 'PICK')
  const staged = wh.lots.filter((l) => l.stockStatus === 'STAGED')

  function resetOutcome() {
    setChosenLot(null)
    setFifoWarn(null)
    setBlocked(null)
    setErr('')
  }

  function run(lotId?: string, overrideReason?: string) {
    setErr('')
    setBlocked(null)
    const r = wh.productionPick({ productId, quantity: qty.trim() === '' ? NaN : Number(qty), lotId, reference, overrideReason }, operatorId)
    if (r.code === 'fifoWarning') {
      setFifoWarn({ lot: lotId!, recommended: r.data?.recommended ?? '', older: r.data?.olderLots ?? [] })
      ops.report(r)
      return
    }
    if (r.code === 'pickBlocked') setBlocked({ lot: lotId!, reasons: r.reasons ?? [] })
    ops.report(r)
    if (r.ok) {
      setFifoWarn(null)
      setOverride('')
      setChosenLot(null)
    } else if (r.code !== 'pickBlocked') setErr(ops.message(r))
  }
  function chooseLot(id: string) {
    setChosenLot(id)
    run(id)
  }
  function followFifo() {
    setFifoWarn(null)
    run(undefined)
  }

  return (
    <div className="space-y-4">
      <div className="panel grid gap-3 p-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
        <div>
          <Label htmlFor="pk-p">{t('field.product')}</Label>
          <NativeSelect
            id="pk-p"
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value)
              resetOutcome()
            }}
          >
            <NativeSelectOption value="">{t('common.selectProduct')}</NativeSelectOption>
            {pickable.map((p) => (
              <NativeSelectOption key={p.id} value={p.id}>
                {p.id} — {p.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div>
          <Label htmlFor="pk-q">
            {t('field.quantity')} {product && <span className="text-ink-3">({t(`unit.${product.unit}`)})</span>}
          </Label>
          <Input
            id="pk-q"
            value={qty}
            onChange={(e) => {
              setQty(e.target.value)
              resetOutcome()
            }}
            type="number"
            min="0"
            step="any"
            className="num"
          />
        </div>
        <div>
          <Label htmlFor="pk-ref">{t('field.moReference')}</Label>
          <Input id="pk-ref" value={reference} onChange={(e) => setReference(e.target.value)} className="code" />
        </div>
        <Button disabled={!productId} onClick={() => run()}>
          <ListOrdered className="size-4" /> {t('pick.pickFifo')}
        </Button>
        <p className="text-[12.5px] text-ink-3 md:col-span-4">{t('pick.intro')}</p>
        {err && (
          <p className="error-text md:col-span-4" role="alert">
            {err}
          </p>
        )}
      </div>

      {fifoWarn && (
        <GateResult
          tone="warning"
          title={t('fifo.warningTitle')}
          text={t('fifo.warningText', { lot: fifoWarn.lot, recommended: fifoWarn.recommended })}
          rows={[
            { label: t('fifo.selected'), value: fifoWarn.lot, code: true },
            { label: t('fifo.recommended'), value: fifoWarn.recommended, code: true },
            { label: t('fifo.olderAvailable'), value: fifoWarn.older.join(', '), code: true },
          ]}
        >
          <div className="flex flex-wrap items-end gap-2 pt-1">
            <Button variant="green" onClick={followFifo}>
              <ListOrdered className="size-4" /> {t('fifo.follow')}
            </Button>
            <div className="min-w-60 flex-1">
              <Label htmlFor="pk-ovr">{t('fifo.overrideReason')}</Label>
              <Input id="pk-ovr" value={override} onChange={(e) => setOverride(e.target.value)} placeholder={t('fifo.overridePh')} />
            </div>
            <Button variant="warn" disabled={!override.trim()} onClick={() => run(fifoWarn.lot, override)}>
              {t('fifo.override')}
            </Button>
          </div>
        </GateResult>
      )}

      {blocked && (
        <GateResult
          tone="blocked"
          title={t('gate.pickBlocked')}
          text={t('gate.pickBlockedText')}
          rows={[
            { label: t('field.lot'), value: blocked.lot, code: true },
            { label: t('field.qcStatus'), value: t(`qc.${wh.lot(blocked.lot)?.qcStatus}`) },
            { label: t('gate.reasons'), value: blocked.reasons.map((r) => t(`block.${r}`)).join(' · ') },
            { label: t('gate.recommended'), value: plan.oldestLotId ? t('gate.useLot', { id: plan.oldestLotId }) : t('gate.noEligible') },
          ]}
        />
      )}

      {productId && (
        <section className="panel">
          <div className="panel-head">
            <h3 className="panel-title">{t('pick.sequence')}</h3>
            <span className="text-[12.5px] text-ink-3">{t('pick.chooseHint')}</span>
          </div>
          <FifoTable plan={plan} showAllocation selectable selected={chosenLot} onSelect={chooseLot} />
        </section>
      )}

      <section className="panel">
        <div className="panel-head">
          <h3 className="panel-title flex items-center gap-2">
            <ClipboardList className="size-4 text-[#73559e]" /> {t('pick.staged')}
          </h3>
          <span className="num text-[12.5px] text-ink-3">{staged.length}</span>
        </div>
        <ul className="divide-y divide-line">
          {staged.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <Link to={`/lots/${s.id}`} className="code link">{s.id}</Link>
              <span className="min-w-0 flex-1 truncate text-[13.5px]">{wh.product(s.productId)?.name}</span>
              <span className="num text-[13px]">{f.qty(s.quantity, wh.product(s.productId))}</span>
              <span className="code text-[12.5px] text-ink-3">
                {wh.location(s)} · {s.reference ?? '—'}
              </span>
              <StatusBadge kind="stock" value={s.stockStatus} />
              <Button variant="secondary" size="sm" onClick={() => ops.report(wh.supplyProduction(s.id, operatorId))}>
                <Factory className="size-3.5" /> {t('pick.confirmSupply')}
              </Button>
            </li>
          ))}
          {!staged.length && <li className="px-4 py-5 text-center text-[13px] text-ink-3">{t('pick.noStaged')}</li>}
        </ul>
      </section>
    </div>
  )
}
