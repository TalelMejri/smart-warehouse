/**
 * KPI calculations from the warehouse state.
 * Period-based supervisor indicators live in performance.ts.
 */
import type { Alert, CycleCount, EventType, KpiValues, Lot, WarehouseEvent } from '@/models/types'
import { TOTAL_POSITIONS } from '@/data/layout'
import { isExpired, isOnHand } from './stock'

/** Event types that would each have needed a paper slip in the AS-IS process. */
export const MOVEMENT_TYPES: EventType[] = [
  'RECEIPT',
  'PUTAWAY',
  'TRANSFER',
  'PRODUCTION_PICK',
  'PRODUCTION_SUPPLY',
  'DISPATCH',
  'RETURN_TO_SUPPLIER',
  'SCRAP',
  'ADJUSTMENT',
]

/** Paper document that the AS-IS process uses for each movement type. */
export const PAPER_SLIP: Partial<Record<EventType, 'ENTRY' | 'EXIT' | 'TRANSFER' | 'PICKING'>> = {
  RECEIPT: 'ENTRY',
  PUTAWAY: 'TRANSFER',
  TRANSFER: 'TRANSFER',
  PRODUCTION_PICK: 'PICKING',
  PRODUCTION_SUPPLY: 'PICKING',
  DISPATCH: 'EXIT',
  RETURN_TO_SUPPLIER: 'EXIT',
  SCRAP: 'EXIT',
  ADJUSTMENT: 'TRANSFER',
}

export const EXIT_TYPES: EventType[] = ['DISPATCH', 'PRODUCTION_PICK']

export function occupiedPositions(lots: Lot[]): number {
  const keys = new Set(lots.filter((l) => isOnHand(l) && l.shelfId && l.position).map((l) => `${l.shelfId}#${l.position}`))
  return keys.size
}

function rootLotId(id: string, lots: Lot[]): string {
  let lot = lots.find((l) => l.id === id)
  while (lot?.parentLotId) lot = lots.find((l) => l.id === lot!.parentLotId)
  return lot?.id ?? id
}

/** % of lot records whose identity, QC decision, location and receipt event are all recorded. */
export function traceabilityCompleteness(lots: Lot[], events: WarehouseEvent[]): number {
  if (!lots.length) return 100
  const received = new Set(events.filter((e) => e.type === 'RECEIPT' && e.lotId).map((e) => e.lotId!))
  const complete = lots.filter((l) => {
    const root = rootLotId(l.id, lots)
    const rootLot = lots.find((x) => x.id === root) ?? l
    const hasReceipt = received.has(root)
    const hasIdentity = !!l.supplier && !!l.receivedAt && !!l.productId
    const qcRecorded = rootLot.qcStatus === 'PENDING_QC' || (!!rootLot.qcBy && !!rootLot.qcAt)
    const located = !isOnHand(l) || (!!l.shelfId && !!l.position)
    return hasReceipt && hasIdentity && qcRecorded && located
  }).length
  return (complete / lots.length) * 100
}

/** % of completed exits whose lot had a recorded QC approval before the exit time (checked in the audit trail). */
export function qcCompliance(lots: Lot[], events: WarehouseEvent[]): number {
  const exits = events.filter((e) => EXIT_TYPES.includes(e.type) && e.status === 'COMPLETED' && e.lotId)
  if (!exits.length) return 100
  const approvals = events.filter((e) => e.type === 'QC_DECISION' && e.newValue === 'APPROVED' && e.lotId)
  const ok = exits.filter((x) => {
    const root = rootLotId(x.lotId!, lots)
    return approvals.some((a) => a.lotId === root && a.ts <= x.ts)
  }).length
  return (ok / exits.length) * 100
}

export function computeKpis(
  lots: Lot[],
  events: WarehouseEvent[],
  alerts: Alert[],
  counts: CycleCount[],
  locateTimesMs: number[],
  today: string,
): KpiValues {
  // Record accuracy: a recount verifies an earlier count and is not counted twice; a difference cleared by the
  // recount was a counting error, so the record was right.
  const countable = counts.filter((c) => c.trigger !== 'RECOUNT')
  const right = countable.filter((c) => c.status === 'MATCH' || c.status === 'CLEARED').length
  const inventoryAccuracy = countable.length ? (right / countable.length) * 100 : null

  const expired = lots.filter((l) => isOnHand(l) && isExpired(l, today))
  const flagged = expired.filter((l) => alerts.some((a) => a.type === 'EXPIRED' && a.lotId === l.id))
  const expiryDetection = expired.length ? (flagged.length / expired.length) * 100 : null

  const digitalMovements = events.filter((e) => MOVEMENT_TYPES.includes(e.type) && e.status === 'COMPLETED').length

  return {
    inventoryAccuracy,
    avgLocateSeconds: locateTimesMs.length ? locateTimesMs.reduce((s, v) => s + v, 0) / locateTimesMs.length / 1000 : null,
    traceability: traceabilityCompleteness(lots, events),
    qcCompliance: qcCompliance(lots, events),
    expiryDetection,
    paperMovements: 0,
    digitalMovements,
    discrepancies: alerts.filter((a) => a.type === 'STOCK_DISCREPANCY' && a.status === 'OPEN').length,
    occupancy: (occupiedPositions(lots) / TOTAL_POSITIONS) * 100,
  }
}
