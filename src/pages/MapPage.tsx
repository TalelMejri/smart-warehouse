import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Search, X, Move, ScanLine, MapPin, CircleAlert } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { Lot, ZoneCode } from '@/models/types'
import { SHELF_MAP, SHELVES, zoneByCode } from '@/data/layout'
import { useWarehouseStore, warehouse } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/hooks/useOps'
import { useFormat } from '@/hooks/useFormat'
import { isOnHand } from '@/rules/stock'
import { useCan } from '@/hooks/useAuth'
import { moveAction } from '@/auth/roles'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageHeader } from '@/components/ui/PageHeader'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { UiModal } from '@/components/ui/UiModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { WarehouseMap } from '@/components/map/WarehouseMap'
import { LotCard } from '@/components/map/LotCard'

const scrollToMap = (block: ScrollLogicalPosition) =>
  requestAnimationFrame(() => document.getElementById('map-anchor')?.scrollIntoView({ behavior: 'smooth', block }))

export default function MapPage() {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const operatorId = useUiStore((s) => s.operatorId)
  const notify = useUiStore((s) => s.notify)
  const ops = useOps()
  const f = useFormat()
  const allowed = useCan()
  const [params, setParams] = useSearchParams()

  const [selectedShelf, setSelectedShelf] = useState<string | null>(null)
  const [selectedZone, setSelectedZone] = useState<ZoneCode | null>(null)
  const [highlight, setHighlight] = useState<string[]>([])
  const [focusLabel, setFocusLabel] = useState('')
  const [q, setQ] = useState('')
  const searchStart = useRef<number | null>(null)
  const [moveLot, setMoveLot] = useState<Lot | null>(null)
  const [pendingTarget, setPendingTarget] = useState<{ shelf: string; position: number } | null>(null)
  const [moveReason, setMoveReason] = useState('')

  /* ---------------------------------------------------------------- search */
  const s = q.trim().toLowerCase()
  const results =
    s.length < 2
      ? []
      : [
          ...wh.onHand
            .filter((l) => {
              const p = wh.product(l.productId)
              return l.id.toLowerCase().includes(s) || l.productId.toLowerCase().includes(s) || !!p?.name.toLowerCase().includes(s)
            })
            .slice(0, 8)
            .map((l) => ({ kind: 'lot' as const, id: l.id, lot: l as Lot | null })),
          ...SHELVES.filter((sh) => sh.id.toLowerCase().includes(s))
            .slice(0, 4)
            .map((sh) => ({ kind: 'shelf' as const, id: sh.id, lot: null as Lot | null })),
        ]

  function onSearchFocus() {
    if (searchStart.current === null) searchStart.current = performance.now()
  }
  function focusOn(target: string, measure = true) {
    const api = warehouse.api
    const up = target.toUpperCase()
    const lot = api.lot(up)
    const product = api.product(up)
    if (lot) {
      if (!lot.shelfId) {
        setHighlight([])
        setSelectedShelf(null)
        setFocusLabel(up)
        notify('warning', t('map.noLocationFor', { id: up }))
        return
      }
      setHighlight([`${lot.shelfId}#${lot.position}`, lot.shelfId])
      setSelectedShelf(lot.shelfId)
      setFocusLabel(up)
    } else if (product) {
      const lots = api.onHand.filter((l) => l.productId === up && l.shelfId)
      setHighlight(lots.flatMap((l) => [`${l.shelfId}#${l.position}`, l.shelfId!]))
      setSelectedShelf(lots[0]?.shelfId ?? null)
      setFocusLabel(up)
    } else if (SHELF_MAP[up]) {
      setHighlight([up])
      setSelectedShelf(up)
      setFocusLabel(up)
    } else return
    setSelectedZone(null)
    if (measure && searchStart.current !== null) {
      api.recordLocateTime(performance.now() - searchStart.current)
      searchStart.current = null
    }
    setQ('')
    scrollToMap('nearest')
  }
  function clearFocus() {
    setHighlight([])
    setFocusLabel('')
    setParams({}, { replace: true })
  }

  // ?focus=LOT-001 / product / shelf (from search, QR, stock table…). Re-runs only when the parameter changes.
  const focusParam = params.get('focus')
  useEffect(() => {
    if (focusParam) focusOn(focusParam, false)
  }, [focusParam])

  /* ------------------------------------------------------------ selection */
  function onShelf(id: string) {
    setSelectedShelf(id)
    setSelectedZone(null)
  }
  function onZone(code: ZoneCode) {
    setSelectedZone(code)
    setSelectedShelf(null)
  }
  const shelf = selectedShelf ? SHELF_MAP[selectedShelf] : null
  const shelfLots = shelf ? Array.from({ length: shelf.positions }, (_, i) => wh.occupancy.byShelf[shelf.id]?.find((l) => l.position === i + 1) ?? null) : []
  const freeCount = shelfLots.filter((x) => !x).length

  const zone = selectedZone ? zoneByCode(selectedZone) : null
  const zoneLots = zone ? wh.onHand.filter((l) => l.shelfId && SHELF_MAP[l.shelfId].zone === zone.code) : []
  const zoneOcc = wh.occupancy.zones.find((z) => z.code === selectedZone)
  const zoneAlerts = wh.openAlerts.filter((a) => zoneLots.some((l) => l.id === a.lotId))
  const unlocated = wh.lots.filter((l) => isOnHand(l) && !l.shelfId)

  /* ----------------------------------------------------------------- move */
  const canMove = (l: Lot) => allowed(moveAction(wh.product(l.productId)?.category))
  function startMove(l: Lot) {
    setMoveLot(l)
    setPendingTarget(null)
    scrollToMap('start')
  }
  function onTarget(shelfId: string, position: number) {
    setPendingTarget({ shelf: shelfId, position })
    setMoveReason('')
  }
  function confirmMove() {
    if (!moveLot || !pendingTarget) return
    const r = ops.report(wh.moveLot(moveLot.id, pendingTarget.shelf, pendingTarget.position, operatorId, moveReason))
    if (r.ok) {
      const id = moveLot.id
      setMoveLot(null)
      setPendingTarget(null)
      focusOn(id, false)
    }
  }

  return (
    <>
      <PageHeader title={t('map.title')} subtitle={t('map.subtitle')}>
        <Button asChild variant="secondary">
          <Link to="/scan">
            <ScanLine className="size-4" /> {t('nav.scan')}
          </Link>
        </Button>
      </PageHeader>

      {/* search */}
      <div className="relative mb-4 max-w-xl">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="ps-9"
          placeholder={t('map.searchPlaceholder')}
          aria-label={t('map.searchPlaceholder')}
          onFocus={onSearchFocus}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) focusOn(results[0].id)
          }}
        />
        {results.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-md border border-line bg-surface py-1 shadow-xl">
            {results.map((r) => (
              <li key={r.kind + r.id}>
                <button className="flex w-full items-center gap-3 px-3 py-2 text-start hover:bg-green-50" onClick={() => focusOn(r.id)}>
                  <MapPin className="size-4 text-ink-3" />
                  <span className="code w-24 shrink-0 text-[13px] font-medium">{r.id}</span>
                  <span className="min-w-0 flex-1 truncate text-sm">{r.lot ? wh.product(r.lot.productId)?.name : t(`zone.${SHELF_MAP[r.id].zone}`)}</span>
                  {r.lot && <span className="code text-[12px] text-ink-3">{wh.location(r.lot) ?? t('common.noLocation')}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {focusLabel && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-warn-500/50 bg-warn-50 px-3 py-2 text-sm">
          <MapPin className="size-4 text-warn" />
          <span>
            {t('map.focused')} <span className="code font-semibold">{focusLabel}</span>
          </span>
          {wh.lot(focusLabel) && (
            <Link to={`/lots/${focusLabel}`} className="link ms-2">
              {t('map.openTrace')}
            </Link>
          )}
          <Button variant="ghost" size="sm" className="ms-auto" onClick={clearFocus}>
            <X className="size-4" /> {t('common.clear')}
          </Button>
        </div>
      )}

      {moveLot && (
        <div className="sticky top-16 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-md border border-green bg-green-50 px-3 py-2.5 text-sm shadow-sm">
          <Move className="size-4 text-green-700" />
          <span>{t('map.moveMode', { id: moveLot.id })}</span>
          <Button variant="secondary" size="sm" className="ms-auto" onClick={() => setMoveLot(null)}>
            {t('common.cancel')}
          </Button>
        </div>
      )}

      <div id="map-anchor" className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <WarehouseMap selectedShelf={selectedShelf} selectedZone={selectedZone} highlight={highlight} moveLot={moveLot} onShelf={onShelf} onZone={onZone} onTarget={onTarget} />

        {/* side panel */}
        <aside className="panel self-start xl:sticky xl:top-20">
          {shelf ? (
            <>
              <div className="panel-head">
                <div>
                  <div className="code text-[17px] font-semibold">{shelf.id}</div>
                  <div className="text-[13px] text-ink-2">{t(`zone.${shelf.zone}`)}</div>
                </div>
                <Button variant="ghost" size="sm" aria-label={t('common.close')} onClick={() => setSelectedShelf(null)}>
                  <X className="size-4" />
                </Button>
              </div>
              <div className="panel-body space-y-3">
                <dl className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-sm bg-canvas p-2">
                    <dt className="text-[11.5px] text-ink-3">{t('map.positions')}</dt>
                    <dd className="num font-semibold">{shelf.positions}</dd>
                  </div>
                  <div className="rounded-sm bg-canvas p-2">
                    <dt className="text-[11.5px] text-ink-3">{t('map.occupied')}</dt>
                    <dd className="num font-semibold">{shelf.positions - freeCount}</dd>
                  </div>
                  <div className="rounded-sm bg-canvas p-2">
                    <dt className="text-[11.5px] text-ink-3">{t('map.available')}</dt>
                    <dd className="num font-semibold text-green-700">{freeCount}</dd>
                  </div>
                </dl>
                {shelfLots.map((l, i) =>
                  l ? (
                    <LotCard key={i} lot={l} position={i + 1}>
                      <Button asChild variant="secondary" size="sm">
                        <Link to={`/lots/${l.id}`}>{t('map.openTrace')}</Link>
                      </Button>
                      {canMove(l) && (
                        <Button variant="secondary" size="sm" onClick={() => startMove(l)}>
                          <Move className="size-3.5" /> {t('map.move')}
                        </Button>
                      )}
                    </LotCard>
                  ) : (
                    <div key={i} className="flex items-center gap-2 rounded-sm border border-dashed border-line-strong px-3 py-2.5 text-[13px] text-ink-3">
                      <span className="code rounded-xs bg-canvas px-1.5 py-0.5 text-[11px]">P{i + 1}</span> {t('map.emptyPosition')}
                    </div>
                  ),
                )}
                <p className="text-[12px] text-ink-3">
                  {t('map.accepts')}: {zoneByCode(shelf.zone).categories.map((c) => t(`category.${c}`)).join(', ')} — {zoneByCode(shelf.zone).qc.map((c) => t(`qc.${c}`)).join(', ')}
                </p>
              </div>
            </>
          ) : zone ? (
            <>
              <div className="panel-head" style={{ borderColor: zone.color }}>
                <div>
                  <div className="text-[16px] font-semibold">{t(`zone.${zone.code}`)}</div>
                  <div className="text-[13px] text-ink-2">{t(`zoneDesc.${zone.code}`)}</div>
                </div>
                <Button variant="ghost" size="sm" aria-label={t('common.close')} onClick={() => setSelectedZone(null)}>
                  <X className="size-4" />
                </Button>
              </div>
              <div className="panel-body space-y-3 text-[13.5px]">
                <div>
                  <div className="mb-1 flex justify-between text-[12.5px] text-ink-2">
                    <span>{t('map.occupancy')}</span>
                    <span className="num">
                      {zoneOcc?.used}/{zoneOcc?.total} · {f.pct(zoneOcc?.pct, 0)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-canvas">
                    <div className="h-2 rounded-full" style={{ width: `${zoneOcc?.pct}%`, background: zone.color }} />
                  </div>
                </div>
                <div className="rounded-sm bg-canvas p-2.5 text-[12.5px]">
                  <div className="font-medium">{t('map.placementRule')}</div>
                  <div className="text-ink-2">{zone.categories.map((c) => t(`category.${c}`)).join(', ')}</div>
                  <div className="text-ink-2">{zone.qc.map((c) => t(`qc.${c}`)).join(', ')}</div>
                </div>
                {zoneAlerts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-medium">{t('nav.alerts')}</div>
                    {zoneAlerts.map((a) => (
                      <Link key={a.id} to="/alerts" className="flex items-center gap-2 rounded-sm border border-line px-2 py-1.5 hover:border-ink-3">
                        <StatusBadge kind="severity" value={a.severity} />
                        <span className="truncate text-[12.5px]">{t(`alertType.${a.type}`)}</span>
                        <span className="code ms-auto text-[12px] text-ink-3">{a.lotId}</span>
                      </Link>
                    ))}
                  </div>
                )}
                <div className="font-medium">
                  {t('map.contents')} <span className="num text-ink-3">({zoneLots.length})</span>
                </div>
                <ul className="divide-y divide-line rounded-sm border border-line">
                  {zoneLots.map((l) => (
                    <li key={l.id}>
                      <button className="flex w-full items-center gap-2 px-2.5 py-2 text-start hover:bg-canvas" onClick={() => focusOn(l.id, false)}>
                        <span className="code w-20 shrink-0 text-[12.5px] font-medium">{l.id}</span>
                        <span className="min-w-0 flex-1 truncate text-[12.5px]">{wh.product(l.productId)?.name}</span>
                        <StatusBadge kind="qc" value={l.qcStatus} />
                      </button>
                    </li>
                  ))}
                  {!zoneLots.length && <li className="px-3 py-3 text-center text-[12.5px] text-ink-3">{t('map.zoneEmpty')}</li>}
                </ul>
              </div>
            </>
          ) : (
            <>
              <EmptyState icon={MapPin} title={t('map.selectTitle')} text={t('map.selectText')} />
              {unlocated.length > 0 && (
                <div className="border-t border-line p-4">
                  <div className="mb-2 flex items-center gap-2 text-[13.5px] font-medium text-warn">
                    <CircleAlert className="size-4" /> {t('map.unlocated', { n: unlocated.length })}
                  </div>
                  {unlocated.map((l) => (
                    <LotCard key={l.id} lot={l}>
                      <p className="w-full text-[12px] text-ink-2">{f.text(l.note)}</p>
                      {canMove(l) && (
                        <Button size="sm" onClick={() => startMove(l)}>
                          <MapPin className="size-3.5" /> {t('map.assignLocation')}
                        </Button>
                      )}
                    </LotCard>
                  ))}
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      <UiModal
        open={!!pendingTarget}
        title={t('map.confirmMove')}
        size="sm"
        onClose={() => setPendingTarget(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingTarget(null)}>{t('common.cancel')}</Button>
            <Button onClick={confirmMove}>
              <Move className="size-4" /> {t('map.confirmMove')}
            </Button>
          </>
        }
      >
        {moveLot && pendingTarget && (
          <p className="text-sm">
            <span className="code font-semibold">{moveLot.id}</span>: <span className="code">{wh.location(moveLot) ?? t('common.noLocation')}</span> →{' '}
            <span className="code font-semibold text-green-700">
              {pendingTarget.shelf}-P{pendingTarget.position}
            </span>
          </p>
        )}
        <Label className="mt-3" htmlFor="mv-reason">{t('field.reasonOptional')}</Label>
        <Input
          id="mv-reason"
          value={moveReason}
          onChange={(e) => setMoveReason(e.target.value)}
          placeholder={t('map.reasonPlaceholder')}
          onKeyDown={(e) => {
            if (e.key === 'Enter') confirmMove()
          }}
        />
        <p className="hint">{t('map.moveAudit', { op: operatorId })}</p>
      </UiModal>
    </>
  )
}
