/**
 * Business rules — pure functions, no UI and no state mutation.
 * They are shared by the store, the pages and the unit tests.
 */
import type { AbcClass, BlockReason, Lot, PlacementIssue, Product, Settings, ZoneCode } from '@/models/types'
import { ABC_FALLBACK, SHELF_MAP, zoneByCode } from '@/data/layout'
import { daysBetween } from '@/utils/date'

/* ------------------------------------------------------------------ expiry */

export type ExpiryState = 'NONE' | 'OK' | 'WARNING' | 'CRITICAL' | 'EXPIRED'

export function daysToExpiry(lot: Pick<Lot, 'expiryDate'>, today: string): number | null {
  return lot.expiryDate ? daysBetween(today, lot.expiryDate) : null
}

/** Expired: expiry date before today. Critical: within N days. Warning: within M days. */
export function expiryState(lot: Pick<Lot, 'expiryDate'>, today: string, s: Pick<Settings, 'expiryCriticalDays' | 'expiryWarningDays'>): ExpiryState {
  const d = daysToExpiry(lot, today)
  if (d === null) return 'NONE'
  if (d < 0) return 'EXPIRED'
  if (d <= s.expiryCriticalDays) return 'CRITICAL'
  if (d <= s.expiryWarningDays) return 'WARNING'
  return 'OK'
}

export const isExpired = (lot: Pick<Lot, 'expiryDate' | 'qcStatus'>, today: string) =>
  lot.qcStatus === 'EXPIRED' || (lot.expiryDate !== null && daysBetween(today, lot.expiryDate) < 0)

/** A lot physically present in the warehouse with quantity. */
export const isOnHand = (lot: Lot) => (lot.stockStatus === 'IN_STOCK' || lot.stockStatus === 'STAGED') && lot.quantity > 0

/* -------------------------------------------------------------- QC gate */

export type ExitMode = 'PICK' | 'DISPATCH'

/**
 * QC & availability gate. Returns every reason that blocks the lot from leaving storage.
 * Rules: pending QC, rejected and expired lots cannot be picked or dispatched;
 * only approved, valid lots with quantity and a known location are eligible.
 * Customer dispatch is for finished products; production picking is for raw materials and packaging.
 */
export function blockReasons(lot: Lot, product: Product | undefined, today: string, mode: ExitMode): BlockReason[] {
  const r: BlockReason[] = []
  if (lot.stockStatus !== 'IN_STOCK') r.push('NOT_IN_STOCK')
  else if (lot.quantity <= 0) r.push('NO_QUANTITY')
  if (lot.qcStatus === 'PENDING_QC') r.push('PENDING_QC')
  if (lot.qcStatus === 'REJECTED') r.push('REJECTED')
  if (isExpired(lot, today)) r.push('EXPIRED')
  if (lot.stockStatus === 'IN_STOCK' && !lot.shelfId) r.push('NO_LOCATION')
  if (product) {
    if (mode === 'DISPATCH' && product.category !== 'FINISHED') r.push('WRONG_FLOW')
    if (mode === 'PICK' && product.category === 'FINISHED') r.push('WRONG_FLOW')
  }
  return r
}

export const isEligible = (lot: Lot, product: Product | undefined, today: string, mode: ExitMode) =>
  blockReasons(lot, product, today, mode).length === 0

/* ------------------------------------------------------------------ FIFO */

/** First In, First Out order: oldest receiving date first; expiry then ID break ties. */
export function fifoSort(lots: Lot[]): Lot[] {
  return [...lots].sort(
    (a, b) =>
      a.receivedAt.localeCompare(b.receivedAt) ||
      (a.expiryDate ?? '9999').localeCompare(b.expiryDate ?? '9999') ||
      a.id.localeCompare(b.id),
  )
}

export interface FifoLine {
  lot: Lot
  rank: number | null
  eligible: boolean
  reasons: BlockReason[]
  allocate: number
}

export interface FifoPlan {
  lines: FifoLine[]
  eligibleOrder: string[]
  totalAvailable: number
  requested: number
  allocated: number
  shortfall: number
  oldestLotId: string | null
  newestLotId: string | null
}

/** Recommended picking sequence for a product and a requested quantity. */
export function fifoPlan(lots: Lot[], product: Product | undefined, requested: number, today: string, mode: ExitMode): FifoPlan {
  const inStock = fifoSort(lots.filter((l) => l.stockStatus === 'IN_STOCK' && l.quantity > 0))
  let remaining = Math.max(0, requested)
  let rank = 0
  const lines: FifoLine[] = inStock.map((lot) => {
    const reasons = blockReasons(lot, product, today, mode)
    const eligible = reasons.length === 0
    let allocate = 0
    if (eligible) {
      allocate = Math.min(lot.quantity, remaining)
      remaining -= allocate
    }
    return { lot, rank: eligible ? ++rank : null, eligible, reasons, allocate }
  })
  const eligibleLines = lines.filter((l) => l.eligible)
  const totalAvailable = eligibleLines.reduce((s, l) => s + l.lot.quantity, 0)
  const allocated = lines.reduce((s, l) => s + l.allocate, 0)
  return {
    lines,
    eligibleOrder: eligibleLines.map((l) => l.lot.id),
    totalAvailable,
    requested,
    allocated,
    shortfall: Math.max(0, requested - allocated),
    oldestLotId: eligibleLines[0]?.lot.id ?? null,
    newestLotId: eligibleLines[eligibleLines.length - 1]?.lot.id ?? null,
  }
}

/** A FIFO violation = picking a lot while an older eligible lot of the same product is available. */
export function fifoCheck(plan: FifoPlan, selectedLotId: string): { violation: boolean; recommendedLotId: string | null; olderLots: string[] } {
  const idx = plan.eligibleOrder.indexOf(selectedLotId)
  if (idx <= 0) return { violation: false, recommendedLotId: plan.oldestLotId, olderLots: [] }
  return { violation: true, recommendedLotId: plan.oldestLotId, olderLots: plan.eligibleOrder.slice(0, idx) }
}

/* ------------------------------------------------------------- placement */

/** Storage organization rules: one lot per position, zone accepts given categories and QC states. */
export function placementIssues(
  lot: Pick<Lot, 'id' | 'qcStatus' | 'shelfId' | 'position' | 'expiryDate'>,
  product: Product | undefined,
  shelf: string,
  position: number,
  allLots: Lot[],
  today: string,
): PlacementIssue[] {
  const sh = SHELF_MAP[shelf]
  if (!sh || position < 1 || position > sh.positions) return ['UNKNOWN_SHELF']
  const issues: PlacementIssue[] = []
  if (lot.shelfId === shelf && lot.position === position) issues.push('SAME_LOCATION')
  const occupant = allLots.find((l) => l.id !== lot.id && l.shelfId === shelf && l.position === position && isOnHand(l))
  if (occupant) issues.push('OCCUPIED')
  const zone = zoneByCode(sh.zone)
  if (product && !zone.categories.includes(product.category)) issues.push('ZONE_CATEGORY')
  const effectiveQc = lot.qcStatus !== 'EXPIRED' && lot.expiryDate && daysBetween(today, lot.expiryDate) < 0 ? 'EXPIRED' : lot.qcStatus
  if (!zone.qc.includes(effectiveQc)) issues.push('ZONE_QC')
  return issues
}

export function lotAt(allLots: Lot[], shelf: string, position: number): Lot | undefined {
  return allLots.find((l) => l.shelfId === shelf && l.position === position && isOnHand(l))
}

/**
 * Zones to try, in order, when storing a lot after QC (hard rules first, then ABC slotting):
 * pending → quarantine; rejected/expired → returns; finished goods → zone of their ABC class
 * (with overflow order); raw materials & packaging → raw materials storage.
 */
export function storageZones(lot: Pick<Lot, 'qcStatus' | 'expiryDate'>, product: Product | undefined, abc: AbcClass, today: string): ZoneCode[] {
  if (lot.qcStatus === 'PENDING_QC') return ['QCQ']
  if (lot.qcStatus === 'REJECTED' || isExpired(lot as Lot, today)) return ['RET', 'QCQ']
  if (product?.category === 'FINISHED') return ABC_FALLBACK[abc]
  return ['RM']
}

/** Best free location for a lot: first zone of `storageZones` with a free, allowed position. */
export function suggestStorage(
  lot: Pick<Lot, 'id' | 'qcStatus' | 'shelfId' | 'position' | 'expiryDate'>,
  product: Product | undefined,
  abc: AbcClass,
  allLots: Lot[],
  today: string,
): { zone: ZoneCode; shelf: string; position: number; preferred: ZoneCode } | null {
  const zones = storageZones(lot, product, abc, today)
  for (const zone of zones) {
    const pos = suggestLocation(lot, product, zone, allLots, today)
    if (pos) return { zone, ...pos, preferred: zones[0] }
  }
  return null
}

/** First free position in a zone that accepts the lot, or null. */
export function suggestLocation(
  lot: Pick<Lot, 'id' | 'qcStatus' | 'shelfId' | 'position' | 'expiryDate'>,
  product: Product | undefined,
  zone: string,
  allLots: Lot[],
  today: string,
): { shelf: string; position: number } | null {
  for (const sh of Object.values(SHELF_MAP)) {
    if (sh.zone !== zone) continue
    for (let p = 1; p <= sh.positions; p++) {
      if (placementIssues(lot, product, sh.id, p, allLots, today).length === 0) return { shelf: sh.id, position: p }
    }
  }
  return null
}
