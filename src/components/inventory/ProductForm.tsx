import { useState, type FormEvent } from 'react'
import { Tag } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { Category, Unit } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'

const CATS: Category[] = ['RAW_MATERIAL', 'PACKAGING', 'FINISHED']
const UNITS: Unit[] = ['kg', 'pcs', 'L', 'roll', 'bag', 'drum']

export function ProductForm({ onDone }: { onDone?: (id: string) => void }) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const ops = useOps()
  const [name, setName] = useState('')
  const [category, setCategory] = useState<Category>('RAW_MATERIAL')
  const [unit, setUnit] = useState<Unit>('kg')
  const [supplier, setSupplier] = useState('')
  const [minStock, setMinStock] = useState('0')
  const [hasExpiry, setHasExpiry] = useState(true)
  const [shelfLifeDays, setShelfLifeDays] = useState('180')
  const [unitCost, setUnitCost] = useState('')
  const [err, setErr] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    const r = wh.registerProduct(
      { name, category, unit, supplier, minStock: Number(minStock), shelfLifeDays: hasExpiry ? Number(shelfLifeDays) : null, unitCost: unitCost.trim() === '' ? undefined : Number(unitCost) },
      operatorId,
    )
    ops.report(r)
    if (r.ok) {
      setErr('')
      onDone?.(r.data!.id)
      setName('')
      setSupplier('')
      setMinStock('0')
      setUnitCost('')
    } else setErr(ops.message(r))
  }

  return (
    <form className="grid gap-3 sm:grid-cols-2" noValidate onSubmit={submit}>
      <div className="sm:col-span-2">
        <Label htmlFor="pf-name">{t('field.productName')} *</Label>
        <Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={3} placeholder={t('inventory.productNamePh')} />
      </div>
      <div>
        <Label htmlFor="pf-cat">{t('field.category')}</Label>
        <NativeSelect id="pf-cat" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
          {CATS.map((c) => (
            <NativeSelectOption key={c} value={c}>{t(`category.${c}`)}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div>
        <Label htmlFor="pf-unit">{t('field.unit')}</Label>
        <NativeSelect id="pf-unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)}>
          {UNITS.map((u) => (
            <NativeSelectOption key={u} value={u}>{t(`unit.${u}`)}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div>
        <Label htmlFor="pf-sup">{t('field.supplier')} *</Label>
        <Input id="pf-sup" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder={t('inventory.supplierPh')} />
      </div>
      <div>
        <Label htmlFor="pf-min">{t('field.minStock')}</Label>
        <Input id="pf-min" value={minStock} onChange={(e) => setMinStock(e.target.value)} type="number" min="0" className="num" />
        <p className="hint">{t('inventory.minStockHint')}</p>
      </div>
      <div>
        <Label htmlFor="pf-cost">{t('field.unitCost')}</Label>
        <Input id="pf-cost" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} type="number" min="0" step="any" className="num" />
        <p className="hint">{t('inventory.unitCostHint')}</p>
      </div>
      <div className="flex items-end gap-3 sm:col-span-2">
        <label className="flex items-center gap-2 pb-2 text-sm">
          <Checkbox checked={hasExpiry} onCheckedChange={(v) => setHasExpiry(v === true)} /> {t('inventory.hasExpiry')}
        </label>
        {hasExpiry && (
          <div className="flex-1">
            <Label htmlFor="pf-life">{t('field.shelfLife')}</Label>
            <Input id="pf-life" value={shelfLifeDays} onChange={(e) => setShelfLifeDays(e.target.value)} type="number" min="1" className="num" />
          </div>
        )}
      </div>
      {err && <p className="error-text sm:col-span-2">{err}</p>}
      <div className="flex items-center gap-3 sm:col-span-2">
        <Button type="submit">
          <Tag className="size-4" /> {t('inventory.registerProduct')}
        </Button>
        <span className="text-[12.5px] text-ink-3">{t('inventory.idAuto')}</span>
      </div>
    </form>
  )
}
