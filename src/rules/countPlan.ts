/**
 * Risk-based cycle counting: a transparent weighted formula, no machine learning.
 *
 * Instead of counting the whole warehouse every six months, every occupied location gets a risk score
 * between 0 and 1 each day, and the team counts the riskiest locations first:
 *
 *   risk = 0.25·movement + 0.25·discrepancy + 0.20·expiry + 0.15·value + 0.15·age
 *
 *   movement     movements in/out of the location in the last 30 days ÷ 10 (capped at 1)
 *   discrepancy  record errors in the last 3 counts of the location ÷ 3
 *   expiry       1 if the lot expires within 30 days (or is expired), 0.6 within 60, 0.3 within 90, else 0
 *   value        stock value of the location ÷ highest stock value (0.5 when the unit cost is unknown)
 *   age          days since the last verification (count, or receipt if never counted) ÷ maximum interval
 *
 * Daily list ("count these N locations today"):
 *   1. mandatory first, whatever the score:
 *        RECOUNT  a count found a difference → a second operator recounts before any correction
 *        OVERDUE  not verified for the maximum interval (180 days) → nothing is ever left uncounted
 *        EXPIRY   expires within 30 days (not yet expired) and not verified in the last 30 days
 *   2. the highest scores until the daily capacity is reached,
 *   3. one random location (same for everybody on a given day, not verified in the last week) so the
 *      formula is regularly checked against locations it ranks low,
 *   4. sorted in walking order (zone, shelf, position).
 * Weights and thresholds are starting values to validate with the supply-chain team.
 */
import type { CountTrigger, CycleCount, Lot, Product, Settings, WarehouseEvent, ZoneCode } from '@/models/types'
import { ZONE_ORDER, locationLabel, zoneOfShelf } from '@/data/layout'
import { daysBetween, dateOf } from '@/utils/date'
import { MOVEMENT_TYPES } from './kpi'

export const RISK_WEIGHTS = { movement: 0.25, discrepancy: 0.25, expiry: 0.2, value: 0.15, age: 0.15 } as const
export type RiskFactor = keyof typeof RISK_WEIGHTS
export const RISK_FACTORS = Object.keys(RISK_WEIGHTS) as RiskFactor[]

export const MOVEMENT_WINDOW_DAYS = 30
/** Movements in the window that give the maximum movement factor. */
export const MOVEMENT_CAP = 10
/** Number of past counts considered for the discrepancy factor. */
export const DISCREPANCY_HISTORY = 3
/** [days to expiry, factor], first match wins. */
export const EXPIRY_STEPS: [number, number][] = [[30, 1], [60, 0.6], [90, 0.3]]
/** Value factor used when the product has no unit cost. */
export const UNKNOWN_VALUE = 0.5
/** EXPIRY trigger: expiring within this many days and not verified within the same number of days. */
export const EXPIRY_TRIGGER_DAYS = 30
/** The random check skips locations verified (counted or received) in the last days: nothing new to learn there. */
export const RANDOM_MIN_DAYS = 7
/** Planning estimate of the time needed to count one location. */
export const MINUTES_PER_LOCATION = 2

export const COUNT_DEFAULTS = { perDay: 10, maxDays: 180 }
export const COUNT_LIMITS = { perDay: [1, 100], maxDays: [30, 730] } as const

export function countSettings(s: Settings): { perDay: number; maxDays: number } {
  return { perDay: s.countPerDay ?? COUNT_DEFAULTS.perDay, maxDays: s.countMaxDays ?? COUNT_DEFAULTS.maxDays }
}

/** Count statuses meaning the stock record was wrong. */
export const RECORD_ERROR = new Set<CycleCount['status']>(['DISCREPANCY', 'ADJUSTED'])

export type MandatoryTrigger = Extract<CountTrigger, 'RECOUNT' | 'OVERDUE' | 'EXPIRY'>
const TRIGGER_PRIORITY: MandatoryTrigger[] = ['RECOUNT', 'OVERDUE', 'EXPIRY']

export interface LocationRisk {
  lot: Lot
  location: string
  zone: ZoneCode | null
  /** Weighted score 0–1 (2 decimals). */
  score: number
  /** Normalized factors 0–1. */
  factors: Record<RiskFactor, number>
  /** Measured inputs, shown to explain the score. */
  details: {
    moves: number
    discrepancies: number
    pastCounts: number
    daysToExpiry: number | null
    value: number | null
    daysSinceCheck: number
    lastCheckKind: 'COUNT' | 'RECEIPT'
  }
  triggers: MandatoryTrigger[]
  /** Operators of the open (unconfirmed) discrepancy: the recount must be done by someone else. */
  recountExcludes: string[]
  /** Two counts confirmed the difference: waiting for a supervisor adjustment, not a counting task. */
  awaitingAdjustment: boolean
}

export interface RiskInput {
  lots: Lot[]
  products: Product[]
  events: WarehouseEvent[]
  counts: CycleCount[]
  settings: Settings
  today: string
}

/** Lots that physically occupy a counted location. */
export const isCountable = (l: Lot) => l.stockStatus === 'IN_STOCK' && !!l.shelfId && !!l.position && l.quantity > 0

export const openDiscrepancies = (counts: CycleCount[], lotId: string) => counts.filter((c) => c.lotId === lotId && c.status === 'DISCREPANCY')

export function expiryFactor(daysToExpiry: number | null): number {
  if (daysToExpiry === null) return 0
  for (const [days, f] of EXPIRY_STEPS) if (daysToExpiry <= days) return f
  return 0
}

const round2 = (v: number) => Math.round(v * 100) / 100

/** Scores every countable location. */
export function scoreLocations({ lots, products, events, counts, settings, today }: RiskInput): LocationRisk[] {
  const { maxDays } = countSettings(settings)
  const productOf = new Map(products.map((p) => [p.id, p]))
  const candidates = lots.filter(isCountable)
  const lotLoc = new Map(lots.map((l) => [l.id, locationLabel(l.shelfId, l.position)]))

  const moves = new Map<string, number>()
  for (const e of events) {
    if (e.status !== 'COMPLETED' || !MOVEMENT_TYPES.includes(e.type)) continue
    if (daysBetween(dateOf(e.ts), today) >= MOVEMENT_WINDOW_DAYS) continue
    for (const loc of new Set([e.from, e.to])) if (loc) moves.set(loc, (moves.get(loc) ?? 0) + 1)
  }

  const valueOf = (l: Lot) => {
    const cost = productOf.get(l.productId)?.unitCost
    return cost === undefined ? null : l.quantity * cost
  }
  const maxValue = Math.max(0, ...candidates.map((l) => valueOf(l) ?? 0))
  const sortedCounts = [...counts].sort((a, b) => b.ts.localeCompare(a.ts))

  return candidates.map((l) => {
    const location = locationLabel(l.shelfId, l.position)!
    // History of the location (recounts belong to the count they verify and are not counted twice).
    const past = sortedCounts.filter((c) => c.trigger !== 'RECOUNT' && (c.location ?? lotLoc.get(c.lotId)) === location).slice(0, DISCREPANCY_HISTORY)
    const discrepancies = past.filter((c) => RECORD_ERROR.has(c.status)).length
    const lastCount = sortedCounts.find((c) => c.lotId === l.id)
    const lastCheck = lastCount?.ts ?? l.receivedAt
    const daysSinceCheck = Math.max(0, daysBetween(dateOf(lastCheck), today))
    const daysToExpiry = l.expiryDate ? daysBetween(today, l.expiryDate) : null
    const value = valueOf(l)
    const m = moves.get(location) ?? 0

    const factors: Record<RiskFactor, number> = {
      movement: Math.min(1, m / MOVEMENT_CAP),
      discrepancy: discrepancies / DISCREPANCY_HISTORY,
      expiry: expiryFactor(daysToExpiry),
      value: value === null ? UNKNOWN_VALUE : maxValue > 0 ? value / maxValue : 0,
      age: Math.min(1, daysSinceCheck / maxDays),
    }
    const score = round2(RISK_FACTORS.reduce((s, k) => s + RISK_WEIGHTS[k] * factors[k], 0))

    const open = openDiscrepancies(counts, l.id)
    const triggers: MandatoryTrigger[] = []
    if (open.length === 1) triggers.push('RECOUNT')
    if (daysSinceCheck >= maxDays) triggers.push('OVERDUE')
    // Already expired lots are handled by the expiry alert (move to returns, scrap); the trigger anticipates.
    if (daysToExpiry !== null && daysToExpiry >= 0 && daysToExpiry <= EXPIRY_TRIGGER_DAYS && daysSinceCheck >= EXPIRY_TRIGGER_DAYS) triggers.push('EXPIRY')

    return {
      lot: l, location, zone: zoneOfShelf(l.shelfId), score, factors,
      details: { moves: m, discrepancies, pastCounts: past.length, daysToExpiry, value, daysSinceCheck, lastCheckKind: lastCount ? 'COUNT' : 'RECEIPT' },
      triggers: TRIGGER_PRIORITY.filter((t) => triggers.includes(t)),
      recountExcludes: [...new Set(open.map((c) => c.operatorId))],
      awaitingAdjustment: open.length >= 2,
    }
  })
}

/** Walking order: zone sequence of the building, then shelf, then position. */
export function walkingOrder(a: { lot: Lot }, b: { lot: Lot }): number {
  const za = ZONE_ORDER.indexOf(zoneOfShelf(a.lot.shelfId) ?? 'QCQ')
  const zb = ZONE_ORDER.indexOf(zoneOfShelf(b.lot.shelfId) ?? 'QCQ')
  return za - zb || (a.lot.shelfId ?? '').localeCompare(b.lot.shelfId ?? '') || (a.lot.position ?? 0) - (b.lot.position ?? 0)
}

/** FNV-1a hash: the "random" location of the day is the same for every user and every reload. */
function dailyHash(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export interface CountTask extends LocationRisk {
  trigger: CountTrigger
}

export interface DoneTask {
  count: CycleCount
  lot: Lot | undefined
  location: string | null
}

export interface CountPlan {
  /** Still to count today, in walking order. */
  tasks: CountTask[]
  /** Counted today (latest count of each lot). */
  done: DoneTask[]
  /** Confirmed discrepancies waiting for a supervisor adjustment. */
  awaiting: LocationRisk[]
  /** Every countable location, highest risk first. */
  ranking: LocationRisk[]
  capacity: number
  maxDays: number
  /** Share of locations verified within the maximum interval (%). */
  coverage: number
  overdue: number
}

export function dailyCountPlan(input: RiskInput): CountPlan {
  const { perDay, maxDays } = countSettings(input.settings)
  const ranking = scoreLocations(input).sort((a, b) => b.score - a.score || a.lot.id.localeCompare(b.lot.id))
  const lotById = new Map(input.lots.map((l) => [l.id, l]))

  const todayCounts = input.counts.filter((c) => dateOf(c.ts) === input.today).sort((a, b) => b.ts.localeCompare(a.ts))
  const doneMap = new Map<string, CycleCount>()
  for (const c of todayCounts) if (!doneMap.has(c.lotId)) doneMap.set(c.lotId, c)
  const done: DoneTask[] = [...doneMap.values()].map((c) => {
    const l = lotById.get(c.lotId)
    return { count: c, lot: l, location: c.location ?? (l ? locationLabel(l.shelfId, l.position) : null) }
  })

  const awaiting = ranking.filter((r) => r.awaitingAdjustment)
  // A lot counted today stays on the list only when its count must be recounted.
  const remaining = ranking.filter((r) => !r.awaitingAdjustment && (!doneMap.has(r.lot.id) || r.triggers.includes('RECOUNT')))
  const mandatory: CountTask[] = remaining
    .filter((r) => r.triggers.length)
    .sort((a, b) => TRIGGER_PRIORITY.indexOf(a.triggers[0]) - TRIGGER_PRIORITY.indexOf(b.triggers[0]) || b.score - a.score)
    .map((r) => ({ ...r, trigger: r.triggers[0] }))
  const optional = remaining.filter((r) => !r.triggers.length)

  let slots = Math.max(0, perDay - done.length - mandatory.length)
  const randomSlots = perDay >= 5 && slots > 1 && optional.length > slots ? 1 : 0
  slots -= randomSlots
  const byRisk: CountTask[] = optional.slice(0, slots).map((r) => ({ ...r, trigger: 'RISK' }))
  const rest = optional.slice(slots)
  const pool = rest.some((r) => r.details.daysSinceCheck >= RANDOM_MIN_DAYS) ? rest.filter((r) => r.details.daysSinceCheck >= RANDOM_MIN_DAYS) : rest
  const random: CountTask[] = randomSlots
    ? [pool.reduce((best, r) => (dailyHash(input.today + r.lot.id) < dailyHash(input.today + best.lot.id) ? r : best))].map((r) => ({ ...r, trigger: 'RANDOM' }))
    : []

  const verified = ranking.filter((r) => r.details.daysSinceCheck < maxDays).length
  return {
    tasks: [...mandatory, ...byRisk, ...random].sort(walkingOrder),
    done,
    awaiting,
    ranking,
    capacity: perDay,
    maxDays,
    coverage: ranking.length ? (verified / ranking.length) * 100 : 100,
    overdue: ranking.length - verified,
  }
}

/** Why a count is being made: recount, a task of today's plan, or a manual count. */
export function triggerFor(plan: CountPlan, counts: CycleCount[], lotId: string): CountTrigger {
  if (openDiscrepancies(counts, lotId).length) return 'RECOUNT'
  return plan.tasks.find((t) => t.lot.id === lotId)?.trigger ?? 'MANUAL'
}
