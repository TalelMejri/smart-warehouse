import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ArrowRightLeft, Map as MapIcon } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { ZoneCode } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { SHELVES, ZONE_ORDER } from '@/data/layout'
import { isOnHand, placementIssues } from '@/rules/stock'
import { useCan } from '@/hooks/useAuth'
import { moveAction } from '@/auth/roles'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { LotSelect } from './LotSelect'

export function TransferForm({ lotId: initialLot }: { lotId?: string }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const ops = useOps()
  const allowed = useCan()
  const [lotId, setLotId] = useState(initialLot ?? '')
  const [zone, setZone] = useState<ZoneCode | ''>('')
  const [target, setTarget] = useState('')
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const lot = wh.lot(lotId)

  function targetsIn(z: ZoneCode) {
    if (!lot) return []
    const out: string[] = []
    for (const sh of SHELVES.filter((s) => s.zone === z))
      for (let p = 1; p <= sh.positions; p++) if (!placementIssues(lot, wh.product(lot.productId), sh.id, p, wh.lots, wh.today).length) out.push(`${sh.id}#${p}`)
    return out
  }
  const zoneOptions = ZONE_ORDER.map((z) => ({ z, free: targetsIn(z).length }))
  const targets = zone ? targetsIn(zone) : []

  function selectLot(id: string) {
    setLotId(id)
    setZone('')
    setTarget('')
  }
  function selectZone(z: ZoneCode | '') {
    setZone(z)
    setTarget(z ? (targetsIn(z)[0] ?? '') : '')
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    setErr('')
    if (!lotId || !target) return setErr(t('transfer.selectTarget'))
    const [shelf, pos] = target.split('#')
    const r = ops.report(wh.moveLot(lotId, shelf, Number(pos), operatorId, reason))
    if (r.ok) {
      setZone('')
      setTarget('')
      setReason('')
    } else setErr(ops.message(r))
  }

  return (
    <form className="panel grid max-w-3xl gap-3 p-4 sm:grid-cols-2" noValidate onSubmit={submit}>
      <p className="text-[13.5px] text-ink-2 sm:col-span-2">{t('transfer.intro')}</p>
      <LotSelect id="tr-lot" value={lotId} onChange={selectLot} className="sm:col-span-2" filter={(l) => isOnHand(l) && allowed(moveAction(wh.product(l.productId)?.category))} />
      {lot && (
        <div className="text-[13px] sm:col-span-2">
          {t('transfer.current')}: <span className="code font-semibold">{wh.location(lot) ?? t('common.noLocation')}</span>
        </div>
      )}
      <div>
        <Label htmlFor="tr-zone">{t('transfer.targetZone')}</Label>
        <NativeSelect id="tr-zone" value={zone} onChange={(e) => selectZone(e.target.value as ZoneCode | '')} disabled={!lot}>
          <NativeSelectOption value="">{t('transfer.selectZone')}</NativeSelectOption>
          {zoneOptions.map((o) => (
            <NativeSelectOption key={o.z} value={o.z} disabled={!o.free}>
              {t(`zone.${o.z}`)} — {o.free ? t('transfer.freeN', { n: o.free }) : t('transfer.notAllowed')}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div>
        <Label htmlFor="tr-pos">{t('transfer.targetPosition')}</Label>
        <NativeSelect id="tr-pos" value={target} onChange={(e) => setTarget(e.target.value)} className="code" disabled={!targets.length}>
          {targets.map((tg) => (
            <NativeSelectOption key={tg} value={tg}>{tg.replace('#', '-P')}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor="tr-reason">{t('field.reasonOptional')}</Label>
        <Input id="tr-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('map.reasonPlaceholder')} />
      </div>
      <p className="text-[12.5px] text-ink-3 sm:col-span-2">{t('transfer.rules')}</p>
      {err && (
        <p className="error-text sm:col-span-2" role="alert">
          {err}
        </p>
      )}
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="submit">
          <ArrowRightLeft className="size-4" /> {t('transfer.submit')}
        </Button>
        {lot && (
          <Button asChild variant="secondary">
            <Link to={`/map?focus=${lot.id}`}>
              <MapIcon className="size-4" /> {t('transfer.onMap')}
            </Link>
          </Button>
        )}
      </div>
    </form>
  )
}
