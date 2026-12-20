import { Link, useNavigate, useSearchParams } from 'react-router'
import { Boxes, PackagePlus, PackageCheck, Tag, ArrowRightLeft, ClipboardList, Truck, Hash, History } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useWarehouseStore } from '@/stores/warehouse'
import { useRole } from '@/hooks/useAuth'
import { INVENTORY_TABS, canOpen } from '@/auth/roles'
import { zoneOfShelf } from '@/data/layout'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/PageHeader'
import { UiTabs, type TabDef } from '@/components/ui/UiTabs'
import { StockTable } from '@/components/inventory/StockTable'
import { ReceiveForm } from '@/components/inventory/ReceiveForm'
import { ProductForm } from '@/components/inventory/ProductForm'
import { TransferForm } from '@/components/inventory/TransferForm'
import { PickForm } from '@/components/inventory/PickForm'
import { ExitForm } from '@/components/inventory/ExitForm'
import { CountForm } from '@/components/inventory/CountForm'
import { PutawayPanel } from '@/components/inventory/PutawayPanel'

export default function InventoryPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const role = useRole()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  // Each role only gets the operations it may perform.
  const allowed = role ? INVENTORY_TABS[role] : []
  const requested = params.get('tab') ?? ''
  const tab = allowed.includes(requested) ? requested : allowed[0]
  const q = (k: string) => params.get(k) ?? undefined

  function setTab(v: string) {
    const next = new URLSearchParams(params)
    next.set('tab', v)
    setParams(next, { replace: true })
  }

  const toPutAway = wh.onHand.filter((l) => zoneOfShelf(l.shelfId) === 'QCQ' && l.qcStatus !== 'PENDING_QC').length
  const all: TabDef[] = [
    { id: 'putaway', label: t('inventory.tab.putaway'), icon: PackageCheck, count: toPutAway },
    { id: 'stock', label: t('inventory.tab.stock'), icon: Boxes, count: wh.onHand.length },
    { id: 'receive', label: t('inventory.tab.receive'), icon: PackagePlus },
    { id: 'register', label: t('inventory.tab.register'), icon: Tag },
    { id: 'transfer', label: t('inventory.tab.transfer'), icon: ArrowRightLeft },
    { id: 'pick', label: t('inventory.tab.pick'), icon: ClipboardList },
    { id: 'exit', label: t('inventory.tab.exit'), icon: Truck },
    { id: 'count', label: t('inventory.tab.count'), icon: Hash },
  ]
  const tabs = allowed.map((id) => all.find((x) => x.id === id)!)

  return (
    <>
      <PageHeader title={t('inventory.title')} subtitle={t('inventory.subtitle')}>
        {canOpen(role, '/audit') && (
          <Button asChild variant="secondary">
            <Link to="/audit">
              <History className="size-4" /> {t('inventory.history')}
            </Link>
          </Button>
        )}
      </PageHeader>
      <UiTabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'putaway' && <PutawayPanel focusLot={q('lot')} />}
      {tab === 'stock' && <StockTable />}
      {tab === 'receive' && <ReceiveForm productId={q('product')} />}
      {tab === 'register' && (
        <div className="panel max-w-2xl p-4">
          <p className="mb-3 text-[13.5px] text-ink-2">{t('inventory.registerIntro')}</p>
          <ProductForm onDone={(id) => navigate(`/products/${id}`)} />
        </div>
      )}
      {tab === 'transfer' && <TransferForm lotId={q('lot')} />}
      {tab === 'pick' && <PickForm productId={q('product')} />}
      {tab === 'exit' && <ExitForm lotId={q('lot')} productId={q('product')} />}
      {tab === 'count' && <CountForm lotId={q('lot')} />}
    </>
  )
}
