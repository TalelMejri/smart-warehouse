import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { Printer, Link2, Download } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { ZoneCode } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useOps } from '@/hooks/useOps'
import { useFormat } from '@/hooks/useFormat'
import { appBaseUrl, lotUrl, productUrl, qrDataUrl } from '@/services/qr'
import { ZONE_ORDER, zoneOfShelf } from '@/data/layout'
import { saveFile } from '@/lib/download'
import { useCan } from '@/hooks/useAuth'
import { useUiStore } from '@/stores/ui'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { PageHeader } from '@/components/ui/PageHeader'
import { QrCode } from '@/components/trace/QrCode'

export default function LabelsPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const ops = useOps()
  const f = useFormat()
  const allowed = useCan()
  const operatorId = useUiStore((s) => s.operatorId)
  const [params] = useSearchParams()

  const [kind, setKind] = useState<'lot' | 'product'>(params.get('product') ? 'product' : 'lot')
  const [zone, setZone] = useState<ZoneCode | ''>('')
  const [only, setOnly] = useState(params.get('lot') ?? params.get('product') ?? '')
  const [baseUrl, setBaseUrl] = useState(wh.settings.qrBaseUrl)

  const lots = wh.onHand.filter((l) => (!zone || zoneOfShelf(l.shelfId) === zone) && (!only || l.id === only || l.productId === only))
  const products = wh.products.filter((p) => !only || p.id === only)
  const count = kind === 'lot' ? lots.length : products.length

  async function download(id: string, url: string) {
    saveFile(await qrDataUrl(url, 768), `QR-${id}.png`)
  }

  const downloadButton = (id: string, url: string) => (
    <button className="no-print self-start rounded-xs p-1 text-ink-3 hover:bg-canvas hover:text-ink" title={t('labels.png')} aria-label={t('labels.png')} onClick={() => download(id, url)}>
      <Download className="size-4" />
    </button>
  )

  return (
    <>
      <div className="no-print">
        <PageHeader title={t('labels.title')} subtitle={t('labels.subtitle')}>
          <Button disabled={!count} onClick={() => window.print()}>
            <Printer className="size-4" /> {t('labels.printN', { n: count })}
          </Button>
        </PageHeader>

        <div className="panel mb-4 grid gap-3 p-4 md:grid-cols-[auto_auto_1fr]">
          <div>
            <Label htmlFor="lb-kind">{t('labels.kind')}</Label>
            <NativeSelect id="lb-kind" value={kind} onChange={(e) => setKind(e.target.value as 'lot' | 'product')} wrapperClassName="w-auto">
              <NativeSelectOption value="lot">{t('labels.lotLabels')}</NativeSelectOption>
              <NativeSelectOption value="product">{t('labels.productLabels')}</NativeSelectOption>
            </NativeSelect>
          </div>
          {kind === 'lot' && (
            <div>
              <Label htmlFor="lb-zone">{t('field.zone')}</Label>
              <NativeSelect id="lb-zone" value={zone} onChange={(e) => setZone(e.target.value as ZoneCode | '')} wrapperClassName="w-auto">
                <NativeSelectOption value="">{t('common.allZones')}</NativeSelectOption>
                {ZONE_ORDER.map((z) => (
                  <NativeSelectOption key={z} value={z}>{t(`zone.${z}`)}</NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
          )}
          <div>
            <Label htmlFor="lb-base">
              <Link2 className="me-1 inline size-3.5" />
              {t('labels.baseUrl')}
            </Label>
            <div className="flex gap-2">
              <Input id="lb-base" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} className="code" placeholder={appBaseUrl()} disabled={!allowed('settings')} />
              {allowed('settings') && (
                <Button variant="secondary" onClick={() => ops.report(wh.updateSettings({ qrBaseUrl: baseUrl.trim() }, operatorId))}>
                  {t('common.save')}
                </Button>
              )}
            </div>
            <p className="hint">{t('labels.baseUrlHint')}</p>
          </div>
          {only && (
            <div className="flex items-center gap-2 text-[13px] md:col-span-3">
              {t('labels.filteredTo')} <span className="code font-semibold">{only}</span>
              <button className="link" onClick={() => setOnly('')}>
                {t('common.clear')}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 print:grid print:grid-cols-2 print:gap-2">
        {kind === 'lot'
          ? lots.map((l) => {
              const url = lotUrl(l.id, wh.settings.qrBaseUrl)
              return (
                <article key={l.id} className="flex break-inside-avoid gap-3 rounded-md border-2 border-[#141c2b] bg-white p-3 text-[#141c2b]">
                  <QrCode value={url} size={112} />
                  <div className="min-w-0 flex-1 text-[12px] leading-snug">
                    <div className="code text-[17px] font-bold">{l.id}</div>
                    <div className="truncate text-[13px] font-semibold">{wh.product(l.productId)?.name}</div>
                    <div className="code text-ink-2">{l.productId}</div>
                    <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2">
                      <dt className="text-ink-3">{t('field.quantity')}</dt>
                      <dd className="num font-medium">{f.qty(l.initialQuantity, wh.product(l.productId))}</dd>
                      <dt className="text-ink-3">{t('field.received')}</dt>
                      <dd className="code">{f.date(l.receivedAt)}</dd>
                      <dt className="text-ink-3">{t('field.expiry')}</dt>
                      <dd className="code">{f.date(l.expiryDate)}</dd>
                      <dt className="text-ink-3">{t('field.location')}</dt>
                      <dd className="code font-semibold">{wh.location(l) ?? '—'}</dd>
                    </dl>
                    <p className="mt-1 text-[10.5px] text-ink-3">{t('labels.statusOnline')}</p>
                  </div>
                  {downloadButton(l.id, url)}
                </article>
              )
            })
          : products.map((p) => {
              const url = productUrl(p.id, wh.settings.qrBaseUrl)
              return (
                <article key={p.id} className="flex break-inside-avoid gap-3 rounded-md border-2 border-[#141c2b] bg-white p-3 text-[#141c2b]">
                  <QrCode value={url} size={112} />
                  <div className="min-w-0 flex-1 text-[12px]">
                    <div className="code text-[16px] font-bold">{p.id}</div>
                    <div className="text-[13px] font-semibold">{p.name}</div>
                    <div className="text-ink-2">
                      {t(`category.${p.category}`)} — {t(`unit.${p.unit}`)}
                    </div>
                  </div>
                  {downloadButton(p.id, url)}
                </article>
              )
            })}
      </div>
    </>
  )
}
