import { useState } from 'react'
import { Link } from 'react-router'
import { Search, Map as MapIcon } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { QcStatus, ZoneCode } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/hooks/useFormat'
import { ZONE_ORDER, zoneOfShelf } from '@/data/layout'
import { expiryState, type ExpiryState } from '@/rules/stock'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { EmptyState } from '@/components/ui/EmptyState'

const QC_FILTERS: QcStatus[] = ['APPROVED', 'PENDING_QC', 'REJECTED', 'EXPIRED']
const EXPIRY_FILTERS: ExpiryState[] = ['EXPIRED', 'CRITICAL', 'WARNING', 'OK', 'NONE']

export function StockTable() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const [q, setQ] = useState('')
  const [zone, setZone] = useState<ZoneCode | '' | 'NONE'>('')
  const [qc, setQc] = useState<QcStatus | ''>('')
  const [exp, setExp] = useState<ExpiryState | ''>('')

  const s = q.trim().toLowerCase()
  const rows = wh.onHand
    .filter((l) => {
      const p = wh.product(l.productId)
      if (s && !`${l.id} ${l.productId} ${p?.name} ${l.supplier} ${l.shelfId ?? ''}`.toLowerCase().includes(s)) return false
      if (zone === 'NONE' ? !!l.shelfId : zone && zoneOfShelf(l.shelfId) !== zone) return false
      if (qc && l.qcStatus !== qc) return false
      if (exp && expiryState(l, wh.today, wh.settings) !== exp) return false
      return true
    })
    .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} className="ps-9" placeholder={t('stock.search')} aria-label={t('stock.search')} />
        </div>
        <NativeSelect value={zone} onChange={(e) => setZone(e.target.value as ZoneCode | '' | 'NONE')} wrapperClassName="w-auto" aria-label={t('field.zone')}>
          <NativeSelectOption value="">{t('common.allZones')}</NativeSelectOption>
          {ZONE_ORDER.map((z) => (
            <NativeSelectOption key={z} value={z}>{t(`zone.${z}`)}</NativeSelectOption>
          ))}
          <NativeSelectOption value="NONE">{t('common.noLocation')}</NativeSelectOption>
        </NativeSelect>
        <NativeSelect value={qc} onChange={(e) => setQc(e.target.value as QcStatus | '')} wrapperClassName="w-auto" aria-label={t('field.qcStatus')}>
          <NativeSelectOption value="">{t('common.allQc')}</NativeSelectOption>
          {QC_FILTERS.map((v) => (
            <NativeSelectOption key={v} value={v}>{t(`qc.${v}`)}</NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect value={exp} onChange={(e) => setExp(e.target.value as ExpiryState | '')} wrapperClassName="w-auto" aria-label={t('field.expiry')}>
          <NativeSelectOption value="">{t('common.allExpiry')}</NativeSelectOption>
          {EXPIRY_FILTERS.map((v) => (
            <NativeSelectOption key={v} value={v}>{t(`expiry.${v}`)}</NativeSelectOption>
          ))}
        </NativeSelect>
        <span className="num ms-auto self-center text-[13px] text-ink-3">{t('stock.count', { n: rows.length })}</span>
      </div>
      <div className="panel overflow-x-auto">
        <table className="table min-w-[900px]">
          <thead>
            <tr>
              <th>{t('field.lot')}</th>
              <th>{t('field.product')}</th>
              <th>{t('field.location')}</th>
              <th className="text-end">{t('field.quantity')}</th>
              <th>{t('field.received')}</th>
              <th>{t('field.expiry')}</th>
              <th>{t('field.qcStatus')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => {
              const es = expiryState(l, wh.today, wh.settings)
              return (
                <tr key={l.id}>
                  <td>
                    <Link to={`/lots/${l.id}`} className="code link">{l.id}</Link>
                  </td>
                  <td>
                    <div className="font-medium">{wh.product(l.productId)?.name}</div>
                    <div className="code text-[12px] text-ink-3">{l.productId}</div>
                  </td>
                  <td className={cn('code text-[13px]', !l.shelfId && 'font-semibold text-warn')}>{wh.location(l) ?? t('common.noLocation')}</td>
                  <td className="num text-end">{f.qty(l.quantity, wh.product(l.productId))}</td>
                  <td className="code text-[13px]">{f.date(l.receivedAt)}</td>
                  <td>
                    <span className="code text-[13px]">{f.date(l.expiryDate)}</span> {['EXPIRED', 'CRITICAL', 'WARNING'].includes(es) && <StatusBadge kind="expiry" value={es} />}
                  </td>
                  <td>
                    <StatusBadge kind="qc" value={l.qcStatus} /> {l.stockStatus === 'STAGED' && <StatusBadge kind="stock" value="STAGED" />}
                  </td>
                  <td className="text-end">
                    {l.shelfId && (
                      <Button asChild variant="ghost" size="sm" aria-label={t('product.showOnMap')}>
                        <Link to={`/map?focus=${l.id}`}>
                          <MapIcon className="size-4" />
                        </Link>
                      </Button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && <EmptyState title={t('common.noResults')} />}
      </div>
    </>
  )
}
