/**
 * Supervisor performance indicators, computed from the recorded data over a period (last N days).
 * Every value is traceable to records of the database: counts, events, lots and alerts.
 */
import type { AdjustCause, Alert, CountTrigger, CycleCount, Lot, Product, WarehouseEvent } from '@/models/types'
import { daysBetween, dateOf, hoursSince } from '@/utils/date'
import { EXIT_TYPES, MOVEMENT_TYPES } from './kpi'
import { RECORD_ERROR } from './countPlan'
import { isExpired, isOnHand } from './stock'

export const inPeriod = (ts: string, today: string, days: number) => daysBetween(dateOf(ts), today) < days
const pct = (n: number, d: number) => (d ? (n / d) * 100 : null)

/** Counts that verify a location for the first time (recounts confirm an earlier count and are not counted twice). */
const primaryCounts = (counts: CycleCount[], today: string, days: number) => counts.filter((c) => c.trigger !== 'RECOUNT' && inPeriod(c.ts, today, days))

/** Inventory record accuracy: counted locations whose stock record was right (a counting error cleared by a recount was right). */
export function recordAccuracy(counts: CycleCount[], today: string, days: number) {
  const list = primaryCounts(counts, today, days)
  const wrong = list.filter((c) => RECORD_ERROR.has(c.status)).length
  return { counted: list.length, wrong, pct: pct(list.length - wrong, list.length) }
}

export type SelectionGroup = 'targeted' | 'random' | 'manual'
export const selectionGroup = (t: CountTrigger | undefined): SelectionGroup =>
  t === 'RANDOM' ? 'random' : t === 'RISK' || t === 'OVERDUE' || t === 'EXPIRY' ? 'targeted' : 'manual'

/** Hit rate = record errors found ÷ locations counted, per selection method (proof that targeting works). */
export function hitRates(counts: CycleCount[], today: string, days: number) {
  const groups: Record<SelectionGroup, { counted: number; found: number; pct: number | null }> = {
    targeted: { counted: 0, found: 0, pct: null }, random: { counted: 0, found: 0, pct: null }, manual: { counted: 0, found: 0, pct: null },
  }
  for (const c of primaryCounts(counts, today, days)) {
    const g = groups[selectionGroup(c.trigger)]
    g.counted++
    if (RECORD_ERROR.has(c.status)) g.found++
  }
  for (const g of Object.values(groups)) g.pct = pct(g.found, g.counted)
  return groups
}

/** Adjusted discrepancies by root cause, most frequent first (Pareto). */
export function rootCauses(counts: CycleCount[], today: string, days: number): { cause: AdjustCause; n: number; cumulative: number }[] {
  const by = new Map<AdjustCause, number>()
  for (const c of primaryCounts(counts, today, days)) if (c.status === 'ADJUSTED' && c.cause) by.set(c.cause, (by.get(c.cause) ?? 0) + 1)
  const rows = [...by.entries()].map(([cause, n]) => ({ cause, n })).sort((a, b) => b.n - a.n || a.cause.localeCompare(b.cause))
  const total = rows.reduce((s, r) => s + r.n, 0)
  let cum = 0
  return rows.map((r) => ((cum += r.n), { ...r, cumulative: total ? (cum / total) * 100 : 0 }))
}

/** Counted locations per week (oldest first), split into correct records and record errors. */
export function weeklyCounts(counts: CycleCount[], today: string, weeks: number) {
  const rows = Array.from({ length: weeks }, () => ({ ok: 0, wrong: 0 }))
  for (const c of counts) {
    if (c.trigger === 'RECOUNT') continue
    const w = Math.floor(daysBetween(dateOf(c.ts), today) / 7)
    if (w < 0 || w >= weeks) continue
    const row = rows[weeks - 1 - w]
    if (RECORD_ERROR.has(c.status)) row.wrong++
    else row.ok++
  }
  return rows
}

/** Hours from receipt to QC decision, for decisions taken in the period. */
export function qcLeadTimes(events: WarehouseEvent[], today: string, days: number): number[] {
  const receipt = new Map<string, string>()
  for (const e of events) if (e.type === 'RECEIPT' && e.lotId && !receipt.has(e.lotId)) receipt.set(e.lotId, e.ts)
  const out: number[] = []
  for (const e of events) {
    if (e.type !== 'QC_DECISION' || !e.lotId || !inPeriod(e.ts, today, days)) continue
    const r = receipt.get(e.lotId)
    if (r) out.push((new Date(e.ts).getTime() - new Date(r).getTime()) / 3_600_000)
  }
  return out
}

export function median(values: number[]): number | null {
  if (!values.length) return null
  const v = [...values].sort((a, b) => a - b)
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}

function rootLot(id: string, lots: Map<string, Lot>): string {
  let l = lots.get(id)
  while (l?.parentLotId) l = lots.get(l.parentLotId)
  return l?.id ?? id
}

/** Exits in the period whose lot had a recorded QC approval before the exit. */
export function qcCompliance(lots: Lot[], events: WarehouseEvent[], today: string, days: number) {
  const map = new Map(lots.map((l) => [l.id, l]))
  const exits = events.filter((e) => EXIT_TYPES.includes(e.type) && e.status === 'COMPLETED' && e.lotId && inPeriod(e.ts, today, days))
  const approvals = events.filter((e) => e.type === 'QC_DECISION' && e.newValue === 'APPROVED' && e.lotId)
  const ok = exits.filter((x) => approvals.some((a) => a.lotId === rootLot(x.lotId!, map) && a.ts <= x.ts)).length
  return { exits: exits.length, ok, pct: pct(ok, exits.length) }
}

/** Picks and dispatches that followed the FIFO recommendation (no justified override). */
export function fifoAdherence(events: WarehouseEvent[], today: string, days: number) {
  const exits = events.filter((e) => EXIT_TYPES.includes(e.type) && e.status === 'COMPLETED' && inPeriod(e.ts, today, days)).length
  const overrides = events.filter((e) => e.type === 'FIFO_OVERRIDE' && inPeriod(e.ts, today, days)).length
  return { exits, overrides, pct: pct(Math.max(0, exits - overrides), exits) }
}

export function openDiscrepancies(alerts: Alert[], now = new Date()) {
  const open = alerts.filter((a) => a.type === 'STOCK_DISCREPANCY' && a.status === 'OPEN')
  const oldestDays = open.length ? Math.max(...open.map((a) => hoursSince(a.createdAt, now) / 24)) : null
  return { open: open.length, oldestDays, overWeek: open.filter((a) => hoursSince(a.createdAt, now) > 24 * 7).length }
}

const lotValue = (l: Lot, products: Map<string, Product>) => {
  const c = products.get(l.productId)?.unitCost
  return c === undefined ? null : l.quantity * c
}

/** Expired stock still on hand and stock expiring soon, with its value when unit costs are known. */
export function stockAtRisk(lots: Lot[], products: Product[], today: string, warningDays: number) {
  const pm = new Map(products.map((p) => [p.id, p]))
  const onHand = lots.filter(isOnHand)
  const expired = onHand.filter((l) => l.qcStatus === 'EXPIRED' || isExpired(l, today))
  const expiring = onHand.filter((l) => !expired.includes(l) && l.expiryDate && daysBetween(today, l.expiryDate) <= warningDays)
  const sum = (ls: Lot[]) => ls.reduce((s, l) => s + (lotValue(l, pm) ?? 0), 0)
  return { expired, expiring, expiredValue: sum(expired), expiringValue: sum(expiring), stockValue: sum(onHand) }
}

export interface OperatorActivity {
  operatorId: string
  movements: number
  qcDecisions: number
  counts: number
  blocked: number
  overrides: number
  total: number
}

/** What each operator code recorded in the period. */
export function operatorActivity(events: WarehouseEvent[], today: string, days: number): OperatorActivity[] {
  const by = new Map<string, OperatorActivity>()
  for (const e of events) {
    if (e.operatorId === 'SYSTEM' || !inPeriod(e.ts, today, days)) continue
    const a = by.get(e.operatorId) ?? { operatorId: e.operatorId, movements: 0, qcDecisions: 0, counts: 0, blocked: 0, overrides: 0, total: 0 }
    if (MOVEMENT_TYPES.includes(e.type) && e.status === 'COMPLETED') a.movements++
    else if (e.type === 'QC_DECISION') a.qcDecisions++
    else if (e.type === 'CYCLE_COUNT') a.counts++
    else if (e.type === 'BLOCKED') a.blocked++
    else if (e.type === 'FIFO_OVERRIDE') a.overrides++
    else continue
    a.total++
    by.set(e.operatorId, a)
  }
  return [...by.values()].sort((a, b) => b.total - a.total || a.operatorId.localeCompare(b.operatorId))
}
