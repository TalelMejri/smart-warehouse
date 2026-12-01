/**
 * State engine helpers shared by the warehouse store and the demo-data generator:
 * ID counters, event recording and the rule pass (expiry auto-flag + alert reconciliation).
 */
import type { Alert, Lot, WarehouseEvent, WarehouseState } from '@/models/types'
import { evaluateConditions, reconcileAlerts } from '@/rules/alerts'
import { isOnHand } from '@/rules/stock'
import { daysBetween, toDateISO } from '@/utils/date'
import { locationLabel } from '@/data/layout'

const pad = (n: number, w: number) => String(n).padStart(w, '0')

export function nextEventId(s: WarehouseState) {
  s.counters.event += 1
  return `EV-${pad(s.counters.event, 5)}`
}
export function nextAlertId(s: WarehouseState) {
  s.counters.alert += 1
  return `AL-${pad(s.counters.alert, 4)}`
}
export function nextNotificationId(s: WarehouseState) {
  s.counters.notification += 1
  return `NT-${pad(s.counters.notification, 4)}`
}
export function nextCountId(s: WarehouseState) {
  s.counters.count += 1
  return `CC-${pad(s.counters.count, 4)}`
}
export function nextLotId(s: WarehouseState) {
  let id: string
  do {
    s.counters.lot += 1
    id = `LOT-${pad(s.counters.lot, 3)}`
  } while (s.lots.some((l) => l.id === id))
  return id
}

export type EventInput = Partial<WarehouseEvent> & Pick<WarehouseEvent, 'type' | 'operatorId'>

export function pushEvent(s: WarehouseState, e: EventInput): WarehouseEvent {
  const ev: WarehouseEvent = {
    id: nextEventId(s),
    ts: e.ts ?? new Date().toISOString(),
    type: e.type,
    operatorId: e.operatorId,
    productId: e.productId ?? null,
    lotId: e.lotId ?? null,
    from: e.from ?? null,
    to: e.to ?? null,
    quantity: e.quantity ?? null,
    previousValue: e.previousValue ?? null,
    newValue: e.newValue ?? null,
    reason: e.reason ?? null,
    reference: e.reference ?? null,
    status: e.status ?? 'COMPLETED',
    tag: e.tag,
  }
  s.events.push(ev)
  return ev
}

export const lotLocation = (l: Lot) => locationLabel(l.shelfId, l.position)

/**
 * Rule pass, run after every state change and at start-up:
 * 1) lots past their expiry date are automatically set to EXPIRED (with an audit event);
 * 2) alert conditions are re-evaluated and reconciled.
 */
export function runRules(s: WarehouseState, now = new Date()): { flagged: Lot[]; created: Alert[] } {
  const today = toDateISO(now)
  const flagged: Lot[] = []
  for (const lot of s.lots) {
    if (!isOnHand(lot) || !lot.expiryDate) continue
    if (lot.qcStatus === 'EXPIRED' || lot.qcStatus === 'REJECTED') continue
    if (daysBetween(today, lot.expiryDate) < 0) {
      const prev = lot.qcStatus
      lot.qcStatus = 'EXPIRED'
      flagged.push(lot)
      pushEvent(s, {
        ts: now.toISOString(),
        type: 'EXPIRY_FLAG',
        operatorId: 'SYSTEM',
        productId: lot.productId,
        lotId: lot.id,
        from: lotLocation(lot),
        to: lotLocation(lot),
        quantity: lot.quantity,
        previousValue: prev,
        newValue: 'EXPIRED',
        reason: '§autoExpiry',
        status: 'WARNING',
        tag: lot.tag,
      })
    }
  }
  const conditions = evaluateConditions(s.products, s.lots, s.settings, today, now)
  const r = reconcileAlerts(s.alerts, conditions, now.toISOString(), () => nextAlertId(s))
  for (const a of r.created) {
    const lot = a.lotId ? s.lots.find((l) => l.id === a.lotId) : undefined
    if (lot?.tag) a.tag = lot.tag
  }
  s.alerts = r.alerts
  return { flagged, created: r.created }
}
