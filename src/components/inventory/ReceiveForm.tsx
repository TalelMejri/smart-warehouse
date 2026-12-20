import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { PackagePlus } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { Lot, Product } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { useRole } from '@/hooks/useAuth'
import { can } from '@/auth/roles'
import { addDays } from '@/utils/date'
import { lotUrl } from '@/services/qr'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { QrCode } from '@/components/trace/QrCode'
import { StatusBadge } from '@/components/ui/StatusBadge'

/** Field defaults proposed when a product is chosen. */
const defaultsFor = (p: Product | undefined, today: string) => ({
  supplier: p?.supplier ?? '',
  expiryDate: p?.shelfLifeDays ? addDays(today, p.shelfLifeDays) : '',
})

/**
 * Receipt into QC quarantine. Storekeepers receive supplier deliveries (raw materials, packaging);
 * production declares its finished output. Either way the lot starts PENDING_QC and QC is notified.
 */
export function ReceiveForm({ productId: initialProduct }: { productId?: string }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const role = useRole()
  const ops = useOps()

  const choices = wh.products.filter((p) => role === 'SUPERVISOR' || (role === 'PRODUCTION' ? p.category === 'FINISHED' : p.category !== 'FINISHED'))
  const [productId, setProductId] = useState(initialProduct && choices.some((p) => p.id === initialProduct) ? initialProduct : '')
  const initial = defaultsFor(wh.product(productId), wh.today)
  const [quantity, setQuantity] = useState('')
  const [supplier, setSupplier] = useState(initial.supplier)
  const [manufacturedAt, setManufacturedAt] = useState('')
  const [expiryDate, setExpiryDate] = useState(initial.expiryDate)
  const [reference, setReference] = useState('')
  const [err, setErr] = useState('')
  const [created, setCreated] = useState<Lot | null>(null)
  const product = wh.product(productId)

  function selectProduct(id: string) {
    setProductId(id)
    const d = defaultsFor(wh.product(id), wh.today)
    setSupplier(d.supplier)
    setExpiryDate(d.expiryDate)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    setErr('')
    if (!productId) return setErr(t('ops.unknownProduct'))
    const r = wh.receiveLot(
      { productId, quantity: quantity.trim() === '' ? NaN : Number(quantity), supplier, manufacturedAt: manufacturedAt || null, expiryDate: expiryDate || null, reference },
      operatorId,
    )
    ops.report(r)
    if (r.ok) {
      setCreated(r.data!)
      setQuantity('')
      setReference('')
    } else setErr(ops.message(r))
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <form className="panel grid gap-3 p-4 sm:grid-cols-2" noValidate onSubmit={submit}>
        <p className="text-[13.5px] text-ink-2 sm:col-span-2">{t('inventory.receiveIntro')}</p>
        <div className="sm:col-span-2">
          <Label htmlFor="rc-p">{t('field.product')} *</Label>
          <NativeSelect id="rc-p" value={productId} onChange={(e) => selectProduct(e.target.value)}>
            <NativeSelectOption value="">{t('common.selectProduct')}</NativeSelectOption>
            {choices.map((p) => (
              <NativeSelectOption key={p.id} value={p.id}>
                {p.id} — {p.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div>
          <Label htmlFor="rc-q">
            {t('field.quantity')} * {product && <span className="text-ink-3">({t(`unit.${product.unit}`)})</span>}
          </Label>
          <Input
            id="rc-q"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            type="number"
            min="0"
            step="any"
            className="num"
            aria-invalid={!!err && !(Number(quantity) > 0)}
          />
        </div>
        <div>
          <Label htmlFor="rc-ref">{t('field.deliveryNote')}</Label>
          <Input id="rc-ref" value={reference} onChange={(e) => setReference(e.target.value)} className="code" placeholder="BL-26-1040" />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="rc-sup">{t('field.supplier')}</Label>
          <Input id="rc-sup" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="rc-mfg">{t('field.manufactured')}</Label>
          <Input id="rc-mfg" value={manufacturedAt} onChange={(e) => setManufacturedAt(e.target.value)} type="date" className="code" max={wh.today} />
        </div>
        <div>
          <Label htmlFor="rc-exp">{t('field.expiry')}</Label>
          <Input id="rc-exp" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} type="date" className="code" />
          <p className="hint">{product?.shelfLifeDays ? t('inventory.expiryAuto', { n: product.shelfLifeDays }) : t('inventory.expiryNone')}</p>
        </div>
        {err && (
          <p className="error-text sm:col-span-2" role="alert">
            {err}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit">
            <PackagePlus className="size-4" /> {t('inventory.receiveSubmit')}
          </Button>
          <span className="text-[12.5px] text-ink-3">{t('inventory.receiveNote', { op: operatorId })}</span>
        </div>
      </form>

      <aside className="panel self-start p-4">
        {created ? (
          <>
            <div className="mb-2 text-[13px] font-medium text-green-700">{t('inventory.lastReceived')}</div>
            <div className="flex items-start gap-3">
              <QrCode value={lotUrl(created.id, wh.settings.qrBaseUrl)} size={104} />
              <div className="min-w-0 text-[13px]">
                <Link to={`/lots/${created.id}`} className="code link text-[16px]">{created.id}</Link>
                <div className="font-medium">{wh.product(created.productId)?.name}</div>
                <div className="code text-ink-2">{wh.location(created)}</div>
                <StatusBadge kind="qc" value={wh.lot(created.id)?.qcStatus ?? created.qcStatus} className="mt-1" />
              </div>
            </div>
            <p className="mt-3 text-[12.5px] text-ink-2">{t('inventory.nextQc')}</p>
            {can(role, 'qcDecision') && (
              <Button asChild variant="secondary" size="sm" className="mt-2">
                <Link to={`/quality?lot=${encodeURIComponent(created.id)}`}>{t('quality.decide')}</Link>
              </Button>
            )}
          </>
        ) : (
          <p className="text-[13px] text-ink-3">{t('inventory.receiveAside')}</p>
        )}
      </aside>
    </div>
  )
}
