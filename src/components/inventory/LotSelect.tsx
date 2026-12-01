import { useI18n } from '@/i18n'
import type { Lot } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'

export function LotSelect({
  id,
  label,
  filter,
  placeholder,
  value,
  onChange,
  className,
}: {
  id: string
  label?: string
  filter?: (l: Lot) => boolean
  placeholder?: string
  value: string
  onChange: (v: string) => void
  className?: string
}) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const options = wh.onHand.filter((l) => l.stockStatus === 'IN_STOCK' && (!filter || filter(l))).sort((a, b) => a.id.localeCompare(b.id))
  return (
    <div className={className}>
      <Label htmlFor={id}>{label ?? t('field.lot')}</Label>
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <NativeSelectOption value="">{placeholder ?? t('common.selectLot')}</NativeSelectOption>
        {options.map((l) => (
          <NativeSelectOption key={l.id} value={l.id}>
            {l.id} — {wh.product(l.productId)?.name} ({wh.location(l) ?? t('common.noLocation')}, {t(`qc.${l.qcStatus}`)})
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  )
}
