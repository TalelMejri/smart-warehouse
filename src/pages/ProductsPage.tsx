import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Plus, Search, TriangleAlert } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { Category } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/hooks/useFormat'
import { isOnHand } from '@/rules/stock'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { PageHeader } from '@/components/ui/PageHeader'
import { UiModal } from '@/components/ui/UiModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { ProductForm } from '@/components/inventory/ProductForm'

const CATS: Category[] = ['RAW_MATERIAL', 'PACKAGING', 'FINISHED']

export default function ProductsPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const f = useFormat()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<Category | ''>('')
  const [showForm, setShowForm] = useState(false)

  const rows = wh.products
    .filter((p) => (!cat || p.category === cat) && (!q || `${p.id} ${p.name} ${p.supplier}`.toLowerCase().includes(q.toLowerCase())))
    .map((p) => {
      const lots = wh.lotsOfProduct(p.id).filter(isOnHand)
      const onHand = lots.reduce((s, l) => s + l.quantity, 0)
      const available = wh.available(p.id)
      return { p, lots: lots.length, onHand, available, low: p.minStock > 0 && available < p.minStock, pending: lots.filter((l) => l.qcStatus === 'PENDING_QC').length }
    })

  function created(id: string) {
    setShowForm(false)
    navigate(`/products/${id}`)
  }

  return (
    <>
      <PageHeader title={t('products.title')} subtitle={t('products.subtitle')}>
        <Button onClick={() => setShowForm(true)}>
          <Plus className="size-4" /> {t('inventory.registerProduct')}
        </Button>
      </PageHeader>

      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} className="ps-9" placeholder={t('products.search')} aria-label={t('products.search')} />
        </div>
        <NativeSelect value={cat} onChange={(e) => setCat(e.target.value as Category | '')} wrapperClassName="w-auto" aria-label={t('field.category')}>
          <NativeSelectOption value="">{t('common.allCategories')}</NativeSelectOption>
          {CATS.map((c) => (
            <NativeSelectOption key={c} value={c}>{t(`category.${c}`)}</NativeSelectOption>
          ))}
        </NativeSelect>
      </div>

      <div className="panel overflow-x-auto">
        <table className="table min-w-[860px]">
          <thead>
            <tr>
              <th>{t('field.productId')}</th>
              <th>{t('field.productName')}</th>
              <th>{t('field.category')}</th>
              <th>{t('field.supplier')}</th>
              <th className="text-end">{t('field.lots')}</th>
              <th className="text-end">{t('products.onHand')}</th>
              <th className="text-end">{t('products.available')}</th>
              <th className="text-end">{t('field.minStock')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.p.id} className="cursor-pointer" onClick={() => navigate(`/products/${r.p.id}`)}>
                <td>
                  <Link to={`/products/${r.p.id}`} className="code link" onClick={(e) => e.stopPropagation()}>
                    {r.p.id}
                  </Link>
                </td>
                <td className="font-medium">
                  {r.p.name}
                </td>
                <td className="text-ink-2">{t(`category.${r.p.category}`)}</td>
                <td className="text-ink-2">{r.p.supplier === 'In-house production' ? t('common.inHouse') : r.p.supplier}</td>
                <td className="num text-end">
                  {r.lots}
                  {!!r.pending && <span className="chip ms-1.5 border border-[#d9a250] text-[#7a4300] dark:border-[#8a6420] dark:text-[#ffd08a] [background:var(--tape)]">{r.pending} QC</span>}
                </td>
                <td className="num text-end">{f.qty(r.onHand, r.p)}</td>
                <td className={cn('num text-end', r.low && 'font-semibold text-warn')}>
                  {r.low && <TriangleAlert className="me-1 inline size-3.5" />}
                  {f.qty(r.available, r.p)}
                </td>
                <td className="num text-end text-ink-3">{r.p.minStock ? f.num(r.p.minStock) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <EmptyState title={t('common.noResults')} />}
      </div>

      <UiModal open={showForm} title={t('inventory.registerProduct')} onClose={() => setShowForm(false)}>
        <ProductForm onDone={created} />
      </UiModal>
    </>
  )
}
