import { Link } from 'react-router'
import { ArrowRight, MoveRight, Truck } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { AbcClass } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { useFormat } from '@/hooks/useFormat'
import { useCan } from '@/hooks/useAuth'
import { ABC_ZONE, isFinishedZone, zoneOfShelf } from '@/data/layout'
import { ABC_THRESHOLDS } from '@/rules/abc'
import { suggestLocation } from '@/rules/stock'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/PageHeader'
import AppChart from '@/components/charts/AppChart'
import { ABC_COLOR } from '@/components/map/WarehouseMap'

function ClassBadge({ cls }: { cls: AbcClass }) {
  return (
    <Badge className="code px-2 font-bold text-white" style={{ backgroundColor: ABC_COLOR[cls] }}>
      {cls}
    </Badge>
  )
}

export default function AbcPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const ops = useOps()
  const f = useFormat()
  const allowed = useCan()
  const rows = wh.abc
  const ranked = rows.filter((r) => !r.isNew)
  const classA = ranked.filter((r) => r.cls === 'A')
  const shareA = classA.reduce((s, r) => s + r.share, 0)

  // Finished lots outside the zone of their class → relocation suggestion.
  const relocations = wh.onHand
    .filter((l) => l.qcStatus === 'APPROVED' && l.stockStatus === 'IN_STOCK' && isFinishedZone(zoneOfShelf(l.shelfId)))
    .map((l) => {
      const cls = wh.abcClass(l.productId)
      const zone = ABC_ZONE[cls]
      return { l, cls, zone, target: zoneOfShelf(l.shelfId) === zone ? null : suggestLocation(l, wh.product(l.productId), zone, wh.lots, wh.today) }
    })
    .filter((x) => zoneOfShelf(x.l.shelfId) !== x.zone)

  const zoneUse = (code: string) => wh.occupancy.zones.find((z) => z.code === code)

  return (
    <>
      <PageHeader title={t('abc.title')} subtitle={t('abc.subtitle')}>
        <Button asChild variant="secondary">
          <Link to="/map">
            {t('nav.map')} <ArrowRight className="size-4 rtl:rotate-180" />
          </Link>
        </Button>
      </PageHeader>

      {/* Zone rules, as in the method guide: A next to the dispatch door, then B, then C. */}
      <section className="mb-4 grid gap-3 md:grid-cols-3">
        {(['A', 'B', 'C'] as const).map((c) => {
          const z = zoneUse(ABC_ZONE[c])
          return (
            <div key={c} className="panel overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 text-white" style={{ backgroundColor: ABC_COLOR[c] }}>
                <span className="code text-[18px] font-bold">{c}</span>
                <span className="text-[13.5px] font-semibold">{t(`zoneShort.${ABC_ZONE[c]}`)}</span>
                {c === 'A' && (
                  <span className="ms-auto inline-flex items-center gap-1 text-[12px] text-white/90">
                    <Truck className="size-3.5" /> {t('map.dispatchDoor')}
                  </span>
                )}
              </div>
              <div className="space-y-1.5 px-4 py-3 text-[13px]">
                <p className="text-ink-2">{t(`abc.rule.${c}`)}</p>
                <p className="num text-[12.5px] text-ink-3">
                  {t('map.occupancy')}: {z?.used}/{z?.total} · {f.pct(z?.pct, 0)}
                </p>
              </div>
            </div>
          )
        })}
      </section>

      <div className="space-y-4">
        <section className="panel overflow-x-auto">
          <div className="panel-head">
            <h3 className="panel-title">{t('abc.title')}</h3>
            <span className="text-[12.5px] text-ink-3">{t('abc.summary', { n: classA.length, p: f.num(shareA, 1) })}</span>
          </div>
          <table className="table min-w-[680px]">
            <thead>
              <tr>
                <th className="w-12">{t('abc.rank')}</th>
                <th>{t('field.product')}</th>
                <th className="text-end">{t('abc.baseline')}</th>
                <th className="text-end">{t('abc.live')}</th>
                <th className="text-end">{t('abc.picks')}</th>
                <th className="text-end">{t('abc.share')}</th>
                <th className="text-end">{t('abc.cumulative')}</th>
                <th>{t('abc.cls')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.productId}>
                  <td className="code text-ink-3">{r.isNew ? '—' : i + 1}</td>
                  <td>
                    <Link to={`/products/${r.productId}`} className="font-medium hover:underline">{wh.product(r.productId)?.name}</Link>
                    <div className="code text-[11.5px] text-ink-3">
                      {r.productId} {r.isNew && <span className="chip ms-1 bg-info-50 text-info">{t('abc.newProduct')}</span>}
                    </div>
                  </td>
                  <td className="num text-end text-ink-2">{f.num(r.baseline, 0)}</td>
                  <td className="num text-end text-ink-2">{f.num(r.live, 0)}</td>
                  <td className="num text-end font-semibold">{f.num(r.picks, 0)}</td>
                  <td className="num text-end">{r.isNew ? '—' : f.pct(r.share, 1)}</td>
                  <td className="num text-end">{r.isNew ? '—' : f.pct(r.cumulative, 1)}</td>
                  <td>
                    <ClassBadge cls={r.cls} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-line px-4 py-2.5 text-[12.5px] text-ink-2">
            {t('abc.method', { a: ABC_THRESHOLDS.A, b: ABC_THRESHOLDS.B })} {t('abc.hardRules')}
          </p>
        </section>

        <div className="grid gap-4 xl:grid-cols-2">
          <section className="panel">
            <div className="panel-head">
              <h3 className="panel-title">{t('abc.chart')}</h3>
            </div>
            <div className="panel-body">
              <AppChart
                type="bar"
                height={280}
                summary={t('abc.chart')}
                labels={ranked.map((r) => r.productId.replace('-2026-', '-'))}
                datasets={[{ label: t('abc.picks'), data: ranked.map((r) => r.picks), color: ranked.map((r) => ABC_COLOR[r.cls]) }]}
              />
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h3 className="panel-title">{t('abc.relocations')}</h3>
              <span className="num text-[12.5px] text-ink-3">{relocations.length}</span>
            </div>
            <p className="px-4 pt-3 text-[12.5px] text-ink-3">{t('abc.relocationsNote')}</p>
            <ul className="divide-y divide-line">
              {relocations.map(({ l, cls, target }) => (
                <li key={l.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[13px]">
                  <Link to={`/lots/${l.id}`} className="code link">{l.id}</Link>
                  <span className="min-w-[8rem] flex-1 truncate">{wh.product(l.productId)?.name}</span>
                  <ClassBadge cls={cls} />
                  <span className="code text-[12px] text-ink-3">{wh.location(l)}</span>
                  <MoveRight className="size-3.5 text-ink-3 rtl:rotate-180" />
                  <span className="code text-[12px] font-semibold text-green-700">{target ? `${target.shelf}-P${target.position}` : t('putaway.noSpace')}</span>
                  {allowed('moveFinished') && target && (
                    <Button size="sm" variant="secondary" onClick={() => ops.report(wh.moveLot(l.id, target.shelf, target.position, operatorId))}>
                      {t('abc.relocate')}
                    </Button>
                  )}
                </li>
              ))}
              {!relocations.length && <li className="px-4 py-5 text-center text-[13px] text-ink-3">{t('abc.noRelocation')}</li>}
            </ul>
          </section>
        </div>
      </div>
    </>
  )
}
