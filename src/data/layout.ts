import type { AbcClass, Operator, Shelf, ZoneCode, ZoneDef } from '@/models/types'

/**
 * Warehouse layout. Location code format: {ZONE}-Z{rack}-S{shelf}, e.g. RM-Z01-S03 = raw materials,
 * rack row 01, shelf 03. Each shelf holds N pallet positions (P1..Pn).
 *
 * Flow: every receipt lands in QC quarantine (QCQ); after the QC decision the storekeeper puts the lot
 * away — raw materials & packaging to RM, finished goods to FGA / FGB / FGC by ABC class (zone A is next
 * to the dispatch door), rejected or expired lots to RET. Production stages material in PCK.
 * Placement rules (hard rules): which categories and QC statuses a zone accepts.
 */
export const ZONES: ZoneDef[] = [
  { code: 'QCQ', racks: 2, levels: 3, positions: 2, color: 'var(--zone-qcq)', categories: ['RAW_MATERIAL', 'PACKAGING', 'FINISHED'], qc: ['PENDING_QC', 'REJECTED', 'EXPIRED'] },
  { code: 'RM', racks: 3, levels: 4, positions: 2, color: 'var(--zone-rm)', categories: ['RAW_MATERIAL', 'PACKAGING'], qc: ['APPROVED'] },
  { code: 'PCK', racks: 1, levels: 4, positions: 2, color: 'var(--zone-pck)', categories: ['RAW_MATERIAL', 'PACKAGING'], qc: ['APPROVED'] },
  { code: 'RET', racks: 1, levels: 3, positions: 2, color: 'var(--zone-ret)', categories: ['RAW_MATERIAL', 'PACKAGING', 'FINISHED'], qc: ['REJECTED', 'EXPIRED'] },
  { code: 'FGA', racks: 1, levels: 4, positions: 2, color: 'var(--zone-fga)', categories: ['FINISHED'], qc: ['APPROVED'], abc: 'A' },
  { code: 'FGB', racks: 1, levels: 4, positions: 2, color: 'var(--zone-fgb)', categories: ['FINISHED'], qc: ['APPROVED'], abc: 'B' },
  { code: 'FGC', racks: 2, levels: 4, positions: 2, color: 'var(--zone-fgc)', categories: ['FINISHED'], qc: ['APPROVED'], abc: 'C' },
]

export const ZONE_ORDER: ZoneCode[] = ['QCQ', 'RM', 'PCK', 'RET', 'FGA', 'FGB', 'FGC']

/** Finished-goods zone of an ABC class. */
export const ABC_ZONE: Record<AbcClass, ZoneCode> = { A: 'FGA', B: 'FGB', C: 'FGC' }
/** Fallback order when the class zone is full: B and C overflow outwards, A is kept for fast movers. */
export const ABC_FALLBACK: Record<AbcClass, ZoneCode[]> = { A: ['FGA', 'FGB', 'FGC'], B: ['FGB', 'FGC', 'FGA'], C: ['FGC', 'FGB', 'FGA'] }

export const zoneByCode = (code: ZoneCode): ZoneDef => ZONES.find((z) => z.code === code)!

const pad = (n: number) => String(n).padStart(2, '0')

export const shelfId = (zone: ZoneCode, rack: number, level: number) => `${zone}-Z${pad(rack)}-S${pad(level)}`

export const SHELVES: Shelf[] = ZONES.flatMap((z) =>
  Array.from({ length: z.racks }, (_, r) =>
    Array.from({ length: z.levels }, (_, l) => ({
      id: shelfId(z.code, r + 1, l + 1),
      zone: z.code,
      rack: r + 1,
      level: l + 1,
      positions: z.positions,
    })),
  ).flat(),
)

export const SHELF_MAP: Record<string, Shelf> = Object.fromEntries(SHELVES.map((s) => [s.id, s]))

export const TOTAL_POSITIONS = SHELVES.reduce((s, sh) => s + sh.positions, 0)

export const zoneOfShelf = (id: string | null): ZoneCode | null => (id && SHELF_MAP[id] ? SHELF_MAP[id].zone : null)

export const isFinishedZone = (z: ZoneCode | null) => z === 'FGA' || z === 'FGB' || z === 'FGC'

export const locationLabel = (shelf: string | null, position: number | null) =>
  shelf ? (position ? `${shelf}-P${position}` : shelf) : null

/**
 * Operator codes used by the sample history.
 * Real employees get their own code when the supervisor creates their account.
 */
export const DEMO_OPERATORS: Operator[] = [
  { id: 'QC-01', role: 'QC_INSPECTOR' },
  { id: 'QC-02', role: 'QC_INSPECTOR' },
  { id: 'WH-01', role: 'STOREKEEPER' },
  { id: 'WH-02', role: 'STOREKEEPER' },
  { id: 'SUP-01', role: 'SUPERVISOR' },
  { id: 'PRD-01', role: 'PRODUCTION' },
  { id: 'SHP-01', role: 'SHIPPING' },
]

/** Locations outside the racks, used in movement records. */
export const EXTERNAL = {
  SUPPLIER: 'SUPPLIER',
  PRODUCTION_LINE: 'PRODUCTION-LINE',
  CUSTOMER: 'CUSTOMER',
  DISPOSAL: 'DISPOSAL',
} as const
