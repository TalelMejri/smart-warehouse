import { TriangleAlert, OctagonAlert, Truck, Factory, DoorOpen } from 'lucide-react'
import { useI18n } from '@/i18n'
import type { Lot, ZoneCode } from '@/models/types'
import { SHELVES, zoneByCode, zoneOfShelf } from '@/data/layout'
import { useWarehouseStore } from '@/stores/warehouse'
import { placementIssues } from '@/rules/stock'
import { cn } from '@/lib/utils'

/** Left: receiving side (quarantine, returns). Middle: materials & production staging. Right: finished goods A→C from the dispatch door. */
const ALL_COLUMNS: ZoneCode[][] = [['QCQ', 'RET'], ['RM', 'PCK'], ['FGA', 'FGB', 'FGC']]
/** ABC class colours (same as the ABC method guide: A red, B orange, C blue). */
export const ABC_COLOR = { A: '#c0392b', B: '#d68910', C: '#2e86c1' } as const

function racksOf(code: ZoneCode) {
  const z = zoneByCode(code)
  return Array.from({ length: z.racks }, (_, r) => SHELVES.filter((s) => s.zone === code && s.rack === r + 1))
}
const short = (id: string) => id.replace('-2026-', '-')

function posClass(l: Lot | undefined) {
  if (!l) return 'border border-dashed border-line-strong bg-white/70 text-ink-3'
  if (l.stockStatus === 'STAGED') return 'bg-[#73559e] text-white'
  switch (l.qcStatus) {
    case 'APPROVED': return 'bg-green text-white'
    case 'PENDING_QC': return 'border border-[#d9a250] text-[#7a4300] dark:border-[#8a6420] dark:text-[#ffd08a] [background:var(--tape)]'
    case 'REJECTED': return 'bg-crit-500 text-white'
    case 'EXPIRED': return 'bg-[#3b1d1a] text-white dark:bg-[#6b2a24]'
  }
}

/**
 * Top-down digital map of the warehouse. Each rack row is drawn as a strip of bays
 * (shelf IDs like RM-Z01-S03); each bay holds pallet positions P1..Pn.
 */
export function WarehouseMap({
  selectedShelf,
  selectedZone,
  highlight,
  compact,
  moveLot,
  onlyZone,
  onShelf,
  onZone,
  onTarget,
}: {
  selectedShelf?: string | null
  selectedZone?: ZoneCode | null
  /** Shelf IDs or "SHELF#POS" keys to highlight (search result). */
  highlight?: string[]
  compact?: boolean
  /** When set, the map shows valid/invalid target positions for this lot. */
  moveLot?: Lot | null
  /** Render a single zone only (used in narrow side panels). */
  onlyZone?: ZoneCode | null
  onShelf?: (id: string) => void
  onZone?: (code: ZoneCode) => void
  onTarget?: (shelf: string, position: number) => void
}) {
  const { t } = useI18n()
  const wh = useWarehouseStore()
  const columns = onlyZone ? [[onlyZone]] : ALL_COLUMNS

  const zoneAlerts: Record<string, { crit: number; warn: number }> = {}
  for (const a of wh.openAlerts) {
    const l = wh.lot(a.lotId)
    const z = zoneOfShelf(l?.shelfId ?? null)
    if (!z) continue
    zoneAlerts[z] ??= { crit: 0, warn: 0 }
    if (a.severity === 'CRITICAL') zoneAlerts[z].crit++
    else if (a.severity === 'WARNING') zoneAlerts[z].warn++
  }
  const occ = Object.fromEntries(wh.occupancy.zones.map((z) => [z.code, z]))

  const lotAt = (shelf: string, pos: number) => wh.occupancy.byShelf[shelf]?.find((l) => l.position === pos)
  const isHi = (shelf: string, pos?: number) => !!highlight?.some((h) => h === shelf || (pos !== undefined && h === `${shelf}#${pos}`))
  function targetState(shelf: string, pos: number): 'ok' | 'bad' | null {
    if (!moveLot) return null
    return placementIssues(moveLot, wh.product(moveLot.productId), shelf, pos, wh.lots, wh.today).length ? 'bad' : 'ok'
  }
  function clickPos(shelf: string, pos: number) {
    if (moveLot) {
      if (targetState(shelf, pos) === 'ok') onTarget?.(shelf, pos)
      return
    }
    onShelf?.(shelf)
  }
  const posTitle = (shelf: string, pos: number) => {
    const l = lotAt(shelf, pos)
    return l ? `${shelf}-P${pos} · ${l.id} · ${wh.product(l.productId)?.name} · ${t(`qc.${l.qcStatus}`)}` : `${shelf}-P${pos} · ${t('map.empty')}`
  }

  return (
    <div className={cn('@container/map relative rounded-lg border-2 border-ink/70 bg-[#f7f9f8] dark:bg-[#0b1324] p-2 sm:p-3', compact && 'text-[11px]')}>
      {/* building edge markers */}
      {!onlyZone && (
        <div className="pointer-events-none absolute -start-[2px] top-6 flex flex-col gap-6 max-md:hidden" aria-hidden="true">
          {[1, 2].map((n) => (
            <span key={n} className="block h-10 w-[4px] bg-[#c27c12]" />
          ))}
        </div>
      )}
      {!onlyZone && (
        <div className={cn('mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[12px] text-ink-2', compact && 'hidden sm:flex')}>
          <span className="inline-flex items-center gap-1.5">
            <DoorOpen className="size-3.5 text-[#c27c12]" /> {t('map.docks')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Factory className="size-3.5 text-[#73559e]" /> {t('map.toProduction')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Truck className="size-3.5 text-forest" /> {t('map.dispatchDoor')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            {(['A', 'B', 'C'] as const).map((c) => (
              <span key={c} className="code rounded-xs px-1 text-[10.5px] font-semibold text-white" style={{ backgroundColor: ABC_COLOR[c] }}>
                {c}
              </span>
            ))}
            {t('nav.abc')}
          </span>
        </div>
      )}

      <div className={cn('grid gap-2 sm:gap-3', !onlyZone && (compact ? '@[520px]/map:grid-cols-[0.82fr_1.3fr_1.3fr]' : '@[700px]/map:grid-cols-[0.82fr_1.3fr_1.3fr]'))}>
        {columns.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-2 sm:gap-3">
            {col.map((code) => {
              const zdef = zoneByCode(code)
              const color = zdef.color
              return (
                <section
                  key={code}
                  className={cn('@container relative rounded-md border-2 bg-surface transition-shadow', selectedZone === code && 'ring-2 ring-ink/60 ring-offset-1')}
                  style={{ borderColor: color, backgroundColor: `color-mix(in srgb, ${color} 5%, white)` }}
                >
                  {code === 'FGA' && !onlyZone && (
                    <span className="absolute -end-[3px] top-2 z-[1] flex items-center gap-1 rounded-s-sm bg-forest px-1.5 py-0.5 text-[10px] font-semibold text-white max-md:hidden" aria-hidden="true">
                      <Truck className="size-3" /> {t('map.dispatchDoor')}
                    </span>
                  )}
                  <button
                    className="flex w-full items-center gap-2 px-2.5 py-1.5 text-start text-white"
                    style={{ backgroundColor: color }}
                    aria-label={`${t(`zone.${code}`)} — ${t('map.inspectZone')}`}
                    onClick={() => onZone?.(code)}
                  >
                    <span className="code rounded-xs bg-black/20 px-1 text-[11px] font-medium">{code}</span>
                    {zdef.abc && (
                      <span className="code rounded-xs px-1.5 text-[11px] font-bold text-white ring-1 ring-white/60" style={{ backgroundColor: ABC_COLOR[zdef.abc] }} title={t('map.abcZone', { c: zdef.abc })}>
                        {zdef.abc}
                      </span>
                    )}
                    <span className="min-w-0 text-[13px] leading-tight font-semibold">{t(`zoneShort.${code}`)}</span>
                    <span className="ms-auto flex items-center gap-1.5">
                      {!!zoneAlerts[code]?.crit && (
                        <span className="inline-flex items-center gap-0.5 rounded-xs bg-surface px-1 text-[11px] font-semibold text-crit">
                          <OctagonAlert className="size-3" />
                          {zoneAlerts[code].crit}
                        </span>
                      )}
                      {!!zoneAlerts[code]?.warn && (
                        <span className="inline-flex items-center gap-0.5 rounded-xs bg-surface px-1 text-[11px] font-semibold text-warn">
                          <TriangleAlert className="size-3" />
                          {zoneAlerts[code].warn}
                        </span>
                      )}
                      <span className="code text-[12px] text-white/90">{Math.round(occ[code]?.pct ?? 0)}%</span>
                    </span>
                  </button>
                  {/* occupancy bar */}
                  <div className="h-1 bg-black/5">
                    <div className="h-1" style={{ width: `${occ[code]?.pct ?? 0}%`, backgroundColor: color }} />
                  </div>

                  <div className="flex flex-col gap-2 p-2">
                    {racksOf(code).map((rack, ri) => (
                      <div key={ri} className="flex gap-1 overflow-x-auto">
                        {rack.map((sh) => (
                          <div
                            key={sh.id}
                            className={cn(
                              'min-w-[46px] flex-1 rounded-sm border bg-surface p-1 transition-colors',
                              selectedShelf === sh.id ? 'border-ink ring-2 ring-ink/70' : 'border-line hover:border-ink-3',
                              isHi(sh.id) && 'animate-pulse-ring border-warn-500 ring-2 ring-warn-500',
                            )}
                          >
                            <button className="code mb-0.5 block w-full truncate text-start text-[10px] leading-3 text-ink-3 hover:text-ink" title={sh.id} onClick={() => onShelf?.(sh.id)}>
                              {compact ? sh.id.slice(-3) : sh.id.replace(`${code}-`, '')}
                            </button>
                            <div className="grid gap-0.5">
                              {Array.from({ length: sh.positions }, (_, i) => i + 1).map((p) => {
                                const l = lotAt(sh.id, p)
                                const ts = targetState(sh.id, p)
                                return (
                                  <button
                                    key={p}
                                    className={cn(
                                      'code flex items-center justify-center overflow-hidden rounded-xs text-[10px] leading-none font-medium',
                                      posClass(l),
                                      isHi(sh.id, p) && 'outline-2 outline-offset-1 outline-warn-500',
                                      ts === 'ok' && 'cursor-copy outline-2 outline-offset-0 outline-green ring-2 ring-green/40',
                                      ts === 'bad' && 'cursor-not-allowed opacity-35',
                                    )}
                                    style={{ height: compact ? '14px' : '22px' }}
                                    title={posTitle(sh.id, p)}
                                    aria-label={posTitle(sh.id, p)}
                                    onClick={() => clickPos(sh.id, p)}
                                  >
                                    {l && !compact && <span className="truncate px-0.5">{short(l.productId)}</span>}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        ))}
      </div>

      {/* legend */}
      {!compact && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[12px] text-ink-2">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-xs bg-green" />
            {t('qc.APPROVED')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-xs border border-[#d9a250] dark:border-[#8a6420] [background:var(--tape)]" />
            {t('qc.PENDING_QC')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-xs bg-crit-500" />
            {t('qc.REJECTED')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-xs bg-[#3b1d1a]" />
            {t('qc.EXPIRED')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-xs bg-[#73559e]" />
            {t('stock.STAGED')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-3 rounded-xs border border-dashed border-line-strong bg-surface" />
            {t('map.empty')}
          </span>
          <span className="text-ink-3">{t('map.tapeNote')}</span>
        </div>
      )}
    </div>
  )
}
