import type { Operator, Shelf, ZoneCode, ZoneDef } from '@/models/types'

/**
 * Warehouse layout (demonstration). Location code format: {ZONE}-Z{rack}-S{shelf},
 * e.g. RM-Z01-S03 = Raw Materials, rack row 01, shelf 03. Each shelf holds N pallet positions (P1..Pn).
 * Placement rules: which categories and QC statuses a zone accepts.
 */
export const ZONES: ZoneDef[] = [
  { code: 'REC', racks: 1, levels: 3, positions: 2, color: 'var(--zone-rec)', categories: ['RAW_MATERIAL', 'PACKAGING', 'SEMI_FINISHED', 'FINISHED'], qc: ['PENDING_QC'] },
  { code: 'INS', racks: 1, levels: 2, positions: 2, color: 'var(--zone-ins)', categories: ['RAW_MATERIAL', 'PACKAGING', 'SEMI_FINISHED', 'FINISHED'], qc: ['PENDING_QC'] },
  { code: 'QCQ', racks: 2, levels: 2, positions: 2, color: 'var(--zone-qcq)', categories: ['RAW_MATERIAL', 'PACKAGING', 'SEMI_FINISHED', 'FINISHED'], qc: ['PENDING_QC', 'REJECTED', 'EXPIRED'] },
  { code: 'RM', racks: 3, levels: 4, positions: 2, color: 'var(--zone-rm)', categories: ['RAW_MATERIAL', 'PACKAGING'], qc: ['APPROVED'] },
  { code: 'SF', racks: 2, levels: 3, positions: 2, color: 'var(--zone-sf)', categories: ['SEMI_FINISHED'], qc: ['APPROVED'] },
  { code: 'FG', racks: 3, levels: 4, positions: 2, color: 'var(--zone-fg)', categories: ['FINISHED'], qc: ['APPROVED'] },
  { code: 'RET', racks: 1, levels: 3, positions: 2, color: 'var(--zone-ret)', categories: ['RAW_MATERIAL', 'PACKAGING', 'SEMI_FINISHED', 'FINISHED'], qc: ['REJECTED', 'EXPIRED'] },
  { code: 'PCK', racks: 1, levels: 4, positions: 2, color: 'var(--zone-pck)', categories: ['RAW_MATERIAL', 'PACKAGING', 'SEMI_FINISHED'], qc: ['APPROVED'] },
]

export const ZONE_ORDER: ZoneCode[] = ['REC', 'INS', 'QCQ', 'RM', 'SF', 'FG', 'RET', 'PCK']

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

export const locationLabel = (shelf: string | null, position: number | null) =>
  shelf ? (position ? `${shelf}-P${position}` : shelf) : null

/** Simulated operators (no authentication in the prototype). */
export const OPERATORS: Operator[] = [
  { id: 'REC-01', role: 'RECEIVING' },
  { id: 'QC-01', role: 'QC_INSPECTOR' },
  { id: 'QC-02', role: 'QC_INSPECTOR' },
  { id: 'WH-01', role: 'STOREKEEPER' },
  { id: 'WH-02', role: 'STOREKEEPER' },
  { id: 'SUP-01', role: 'SUPERVISOR' },
  { id: 'PRD-01', role: 'PRODUCTION' },
  { id: 'SHP-01', role: 'SHIPPING' },
  { id: 'SYSTEM', role: 'SYSTEM' },
]

export const operatorRole = (id: string) => OPERATORS.find((o) => o.id === id)?.role ?? 'STOREKEEPER'

/** Locations outside the racks, used in movement records. */
export const EXTERNAL = {
  SUPPLIER: 'SUPPLIER',
  PRODUCTION_LINE: 'PRODUCTION-LINE',
  CUSTOMER: 'CUSTOMER',
  DISPOSAL: 'DISPOSAL',
} as const
