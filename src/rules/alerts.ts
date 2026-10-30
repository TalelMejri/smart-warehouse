/**
 * Rule-based alert engine (deterministic rules — no AI).
 * evaluateConditions() lists every condition currently true in the state;
 * reconcileAlerts() opens new alerts, auto-closes alerts whose condition disappeared,
 * and keeps manual resolutions until the condition clears.
 */
import type { Alert, AlertType, Lot, Product, Settings, Severity } from '@/models/types'
import { zoneOfShelf } from '@/data/layout'
import { daysToExpiry, expiryState, isExpired, isOnHand } from './stock'
import { hoursSince } from '@/utils/date'

export interface AlertCondition {
  key: string
  type: AlertType
  severity: Severity
  productId: string | null
  lotId: string | null
  data: Record<string, string | number>
}

/** Alerts raised by events (not by a state rule); they stay open until resolved by a person or an adjustment. */
export const EVENT_ALERT_TYPES: AlertType[] = ['FIFO_VIOLATION', 'STOCK_DISCREPANCY']

export function availableQuantity(productId: string, lots: Lot[], today: string): number {
  return lots
    .filter((l) => l.productId === productId && l.stockStatus === 'IN_STOCK' && l.qcStatus === 'APPROVED' && !isExpired(l, today))
    .reduce((s, l) => s + l.quantity, 0)
}

export function evaluateConditions(products: Product[], lots: Lot[], settings: Settings, today: string, now = new Date()): AlertCondition[] {
  const out: AlertCondition[] = []
  for (const lot of lots) {
    if (!isOnHand(lot)) continue
    const base = { productId: lot.productId, lotId: lot.id }
    const exp = expiryState(lot, today, settings)
    const days = daysToExpiry(lot, today)
    if (exp === 'EXPIRED' || lot.qcStatus === 'EXPIRED') {
      out.push({ ...base, key: `EXPIRED:${lot.id}`, type: 'EXPIRED', severity: 'CRITICAL', data: { days: Math.abs(days ?? 0), expiry: lot.expiryDate ?? '—' } })
    } else if (exp === 'CRITICAL' || exp === 'WARNING') {
      out.push({ ...base, key: `EXPIRING_SOON:${lot.id}:${exp}`, type: 'EXPIRING_SOON', severity: exp, data: { days: days ?? 0, expiry: lot.expiryDate ?? '—' } })
    }
    if (lot.stockStatus === 'IN_STOCK' && !lot.shelfId) {
      out.push({ ...base, key: `MISSING_LOCATION:${lot.id}`, type: 'MISSING_LOCATION', severity: 'WARNING', data: {} })
    }
    if (lot.qcStatus === 'PENDING_QC') {
      const h = Math.floor(hoursSince(lot.receivedAt, now))
      const sev: Severity = h >= settings.pendingQcMaxHours ? 'WARNING' : 'INFO'
      out.push({ ...base, key: `PENDING_QC:${lot.id}:${sev}`, type: 'PENDING_QC', severity: sev, data: { hours: h, max: settings.pendingQcMaxHours } })
    }
    if (lot.qcStatus === 'REJECTED') {
      const inReturns = zoneOfShelf(lot.shelfId) === 'RET'
      const sev: Severity = inReturns ? 'INFO' : 'WARNING'
      out.push({ ...base, key: `REJECTED:${lot.id}:${sev}`, type: 'REJECTED', severity: sev, data: { zone: zoneOfShelf(lot.shelfId) ?? '—' } })
    }
  }
  for (const p of products) {
    if (p.minStock <= 0) continue
    const available = availableQuantity(p.id, lots, today)
    if (available < p.minStock) {
      out.push({ key: `LOW_STOCK:${p.id}`, type: 'LOW_STOCK', severity: 'WARNING', productId: p.id, lotId: null, data: { available, min: p.minStock, unit: p.unit } })
    }
  }
  return out
}

export function reconcileAlerts(
  alerts: Alert[],
  conditions: AlertCondition[],
  nowIso: string,
  nextId: () => string,
): { alerts: Alert[]; created: Alert[]; autoResolved: Alert[] } {
  const active = new Map(conditions.map((c) => [c.key, c]))
  const created: Alert[] = []
  const autoResolved: Alert[] = []
  const next = alerts.map((a) => {
    if (EVENT_ALERT_TYPES.includes(a.type)) return a
    if (active.has(a.key)) return a
    if (a.status === 'OPEN') {
      const closed: Alert = { ...a, status: 'RESOLVED', resolution: 'AUTO', resolvedAt: nowIso, resolvedBy: 'SYSTEM', conditionCleared: true }
      autoResolved.push(closed)
      return closed
    }
    return a.conditionCleared ? a : { ...a, conditionCleared: true }
  })
  for (const c of conditions) {
    const blocking = next.some((a) => a.key === c.key && (a.status === 'OPEN' || !a.conditionCleared))
    if (blocking) continue
    const alert: Alert = {
      id: nextId(),
      key: c.key,
      type: c.type,
      severity: c.severity,
      productId: c.productId,
      lotId: c.lotId,
      createdAt: nowIso,
      status: 'OPEN',
      resolvedAt: null,
      resolvedBy: null,
      resolution: null,
      note: null,
      conditionCleared: false,
      data: c.data,
    }
    created.push(alert)
    next.push(alert)
  }
  return { alerts: next, created, autoResolved }
}

export const SEVERITY_RANK: Record<Severity, number> = { CRITICAL: 0, WARNING: 1, INFO: 2 }
