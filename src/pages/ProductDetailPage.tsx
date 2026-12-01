import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { PackagePlus, ClipboardList, Printer, Map as MapIcon, ListOrdered } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/hooks/useFormat'
import { productUrl } from '@/services/qr'
import { isOnHand } from '@/rules/stock'
import { useRole } from '@/hooks/useAuth'
import { INVENTORY_TABS, canOpen } from '@/auth/roles'
import { ABC_ZONE } from '@/data/layout'
import { ABC_COLOR } from '@/components/map/WarehouseMap'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { PageHeader } from '@/components/ui/PageHeader'
import { QrCode } from '@/components/trace/QrCode'
import { FifoTable } from '@/components/inventory/FifoTable'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { EmptyState } from '@/components/ui/EmptyState'

export default function ProductDetailPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const role = useRole()
  const tabs = role ? INVENTORY_TABS[role] : []
  const id = String(useParams().id ?? '').toUpperCase()
  const p = wh.product(id)
  const [showHistory, setShowHistory] = useState(false)

  if (!p)
    return (
      <EmptyState title={t('product.notFound', { id })}>
        <Button asChild variant="secondary">
          <Link to="/products">{t('nav.products')}</Link>
        </Button>
      </EmptyState>
    )

  const lots = wh
    .lotsOfProduct(id)
    .filter((l) => showHistory || isOnHand(l))
    .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt))
  const mode = p.category === 'FINISHED' ? 'DISPATCH' : 'PICK'
  const plan = wh.plan(id, 0, mode)
  const onHand = wh.lotsOfProduct(id).filter(isOnHand).reduce((s, l) => s + l.quantity, 0)
  const available = wh.available(p.id)

  return (
    <>
      <PageHeader title={p.name} subtitle={`${t(`category.${p.category}`)} — ${p.supplier === 'In-house production' ? t('common.inHouse') : p.supplier}`}>
        <Button asChild variant="secondary">
          <Link to={`/map?focus=${p.id}`}>
            <MapIcon className="size-4" /> {t('product.showOnMap')}
          </Link>
        </Button>
        {tabs.includes('receive') && (
          <Button asChild variant="secondary">
            <Link to={`/inventory?tab=receive&product=${p.id}`}>
              <PackagePlus className="size-4" /> {t('inventory.tab.receive')}
            </Link>
          </Button>
        )}
        {tabs.includes(mode === 'PICK' ? 'pick' : 'exit') && (
          <Button asChild>
            <Link to={`/inventory?tab=${mode === 'PICK' ? 'pick' : 'exit'}&product=${p.id}`}>
              <ClipboardList className="size-4" /> {mode === 'PICK' ? t('inventory.tab.pick') : t('inventory.tab.exit')}
            </Link>
          </Button>
        )}
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <div className="panel">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 p-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-[12px] text-ink-3">{t('field.productId')}</dt>
              <dd className="code font-semibold">{p.id}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-3">{t('field.unit')}</dt>
              <dd>{t(`unit.${p.unit}`)}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-3">{t('products.onHand')}</dt>
              <dd className="num font-semibold">{f.qty(onHand, p)}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-3">{t('products.available')}</dt>
              <dd className={cn('num font-semibold', p.minStock && available < p.minStock ? 'text-warn' : 'text-green-700')}>{f.qty(available, p)}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-3">{t('field.minStock')}</dt>
              <dd className="num">{p.minStock ? f.qty(p.minStock, p) : '—'}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-3">{t('field.shelfLife')}</dt>
              <dd className="num">{p.shelfLifeDays ? t('common.days', { n: p.shelfLifeDays }) : t('expiry.NONE')}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-3">{t('field.unitCost')}</dt>
              <dd className="num">{p.unitCost === undefined ? '—' : `${f.num(p.unitCost, 2)} TND`}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-3">{t('field.category')}</dt>
              <dd>{t(`category.${p.category}`)}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-ink-3">{t('product.flow')}</dt>
              <dd>{mode === 'PICK' ? t('product.flowPick') : t('product.flowDispatch')}</dd>
            </div>
            {p.category === 'FINISHED' && (
              <div>
                <dt className="text-[12px] text-ink-3">{t('putaway.abcClass')}</dt>
                <dd className="flex items-center gap-2">
                  <span className="code rounded-xs px-1.5 font-bold text-white" style={{ backgroundColor: ABC_COLOR[wh.abcClass(p.id)] }}>
                    {wh.abcClass(p.id)}
                  </span>
                  <span className="text-[12.5px] text-ink-2">{t(`zoneShort.${ABC_ZONE[wh.abcClass(p.id)]}`)}</span>
                </dd>
              </div>
            )}
          </dl>
        </div>
        <div className="panel flex flex-col items-center justify-center gap-2 p-4">
          <QrCode value={productUrl(p.id, wh.settings.qrBaseUrl)} size={132} label={p.id} />
          {canOpen(role, '/labels') && (
            <Button asChild variant="secondary" size="sm">
              <Link to={`/labels?product=${p.id}`}>
                <Printer className="size-3.5" /> {t('labels.print')}
              </Link>
            </Button>
          )}
        </div>
      </div>

      <section className="panel mt-4">
        <div className="panel-head">
          <h3 className="panel-title flex items-center gap-2">
            <ListOrdered className="size-4 text-brand" /> {t('product.fifoTitle')}
          </h3>
          <span className="text-[12.5px] text-ink-3">{t('product.fifoNote')}</span>
        </div>
        <FifoTable plan={plan} />
      </section>

      <section className="panel mt-4">
        <div className="panel-head">
          <h3 className="panel-title">{t('product.lotsTitle')}</h3>
          <label className="flex items-center gap-2 text-[13px] text-ink-2">
            <Checkbox checked={showHistory} onCheckedChange={(v) => setShowHistory(v === true)} /> {t('product.includeHistory')}
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="table min-w-[760px]">
            <thead>
              <tr>
                <th>{t('field.lot')}</th>
                <th>{t('field.location')}</th>
                <th className="text-end">{t('field.quantity')}</th>
                <th>{t('field.received')}</th>
                <th>{t('field.expiry')}</th>
                <th>{t('field.qcStatus')}</th>
                <th>{t('field.stockStatus')}</th>
              </tr>
            </thead>
            <tbody>
              {lots.map((l) => (
                <tr key={l.id}>
                  <td>
                    <Link to={`/lots/${l.id}`} className="code link">{l.id}</Link>
                  </td>
                  <td className="code text-[13px]">{wh.location(l) ?? '—'}</td>
                  <td className="num text-end">{f.qty(l.quantity, p)}</td>
                  <td className="code text-[13px]">{f.date(l.receivedAt)}</td>
                  <td className="code text-[13px]">{f.date(l.expiryDate)}</td>
                  <td>
                    <StatusBadge kind="qc" value={l.qcStatus} />
                  </td>
                  <td>
                    <StatusBadge kind="stock" value={l.stockStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
