import { describe, expect, it } from 'vitest'
import { buildDemoState } from '@/data/seed'
import { RISK_FACTORS, RISK_WEIGHTS, dailyCountPlan, expiryFactor, scoreLocations, walkingOrder, type RiskInput } from '@/rules/countPlan'
import { hitRates, recordAccuracy, rootCauses } from '@/rules/performance'
import { createWarehouse } from '@/stores/warehouse'
import { todayISO } from '@/utils/date'

const s = buildDemoState()
const today = todayISO()
const input: RiskInput = { lots: s.lots, products: s.products, events: s.events, counts: s.counts, settings: s.settings, today }
const store = () => createWarehouse({ source: 'memory' }).api

describe('risk score (weighted formula)', () => {
  it('uses weights that add up to 1 and scores between 0 and 1', () => {
    expect(RISK_FACTORS.reduce((t, k) => t + RISK_WEIGHTS[k], 0)).toBeCloseTo(1, 10)
    for (const r of scoreLocations(input)) {
      expect(r.score).toBeGreaterThanOrEqual(0)
      expect(r.score).toBeLessThanOrEqual(1)
      const sum = RISK_FACTORS.reduce((t, k) => t + RISK_WEIGHTS[k] * r.factors[k], 0)
      expect(Math.abs(sum - r.score)).toBeLessThanOrEqual(0.0051)
    }
  })
  it('steps the expiry factor at 30 / 60 / 90 days', () => {
    expect([expiryFactor(-3), expiryFactor(30), expiryFactor(31), expiryFactor(60), expiryFactor(90), expiryFactor(91), expiryFactor(null)]).toEqual([1, 1, 0.6, 0.6, 0.3, 0, 0])
  })
  it('reproduces the worked example of the method (A1-03 = 0.74)', () => {
    const x = { movement: Math.min(1, 40 / 30), discrepancy: 2 / 3, expiry: expiryFactor(25), value: 18 / 25, age: 20 / 180 }
    expect(RISK_FACTORS.reduce((t, k) => t + RISK_WEIGHTS[k] * x[k], 0)).toBeCloseTo(0.74, 2)
  })
  it('only scores lots that occupy a location', () => {
    const r = scoreLocations(input)
    expect(r.every((x) => x.lot.stockStatus === 'IN_STOCK' && x.lot.shelfId && x.lot.position)).toBe(true)
    expect(r.some((x) => x.lot.id === 'LOT-014')).toBe(false) // outdoor lot without a location
  })
})

describe('daily count plan', () => {
  const plan = dailyCountPlan(input)
  it('puts mandatory locations first: recount, overdue (6-month rule), expiring', () => {
    const byLot = Object.fromEntries(plan.tasks.map((t) => [t.lot.id, t.trigger]))
    expect(byLot['LOT-013']).toBe('RECOUNT')
    expect(byLot['LOT-024']).toBe('OVERDUE')
    expect(byLot['LOT-006']).toBe('EXPIRY')
    expect(plan.ranking.find((r) => r.lot.id === 'LOT-013')!.recountExcludes).toEqual(['WH-02'])
  })
  it('fills the daily capacity with the highest scores plus exactly one random check, in walking order', () => {
    expect(plan.tasks).toHaveLength(plan.capacity)
    expect(plan.tasks.filter((t) => t.trigger === 'RANDOM')).toHaveLength(1)
    const risk = plan.tasks.filter((t) => t.trigger === 'RISK').map((t) => t.score)
    const notChosen = plan.ranking.filter((r) => !r.triggers.length && !plan.tasks.some((t) => t.lot.id === r.lot.id)).map((r) => r.score)
    expect(Math.min(...risk)).toBeGreaterThanOrEqual(Math.max(...notChosen))
    expect([...plan.tasks].sort(walkingOrder).map((t) => t.lot.id)).toEqual(plan.tasks.map((t) => t.lot.id))
  })
  it('is the same for every user on a given day', () => {
    expect(dailyCountPlan(input).tasks.map((t) => t.lot.id)).toEqual(plan.tasks.map((t) => t.lot.id))
  })
  it('reports the 180-day coverage', () => {
    expect(plan.overdue).toBeGreaterThanOrEqual(1)
    expect(plan.coverage).toBeLessThan(100)
  })
  it('moves a counted location to "done" and records why it was counted', () => {
    const wh = store()
    const task = wh.countPlan.tasks.find((t) => t.trigger === 'RISK')!
    expect(wh.cycleCount(task.lot.id, task.lot.quantity, 'WH-01').code).toBe('countMatch')
    const after = wh.countPlan
    expect(after.tasks.some((t) => t.lot.id === task.lot.id)).toBe(false)
    expect(after.done.map((d) => d.count.lotId)).toContain(task.lot.id)
    expect(after.tasks.length + after.done.length).toBe(after.capacity)
    expect(wh.state.counts.at(-1)!.trigger).toBe('RISK')
    expect(wh.state.counts.at(-1)!.location).toBe(task.location)
  })
  it('keeps a location on the list for its recount after a difference', () => {
    const wh = store()
    const task = wh.countPlan.tasks.find((t) => t.trigger === 'RISK')!
    wh.cycleCount(task.lot.id, task.lot.quantity + 1, 'WH-01')
    expect(wh.countPlan.tasks.find((t) => t.lot.id === task.lot.id)?.trigger).toBe('RECOUNT')
  })
  it('lets only a supervisor change the plan settings, within limits', () => {
    const wh = store()
    expect(wh.updateSettings({ countPerDay: 15 }, 'WH-01').ok).toBe(false)
    expect(wh.updateSettings({ countPerDay: 0 }, 'SUP-01').code).toBe('invalidCountSettings')
    expect(wh.updateSettings({ countPerDay: 15, countMaxDays: 120 }, 'SUP-01').ok).toBe(true)
    expect(wh.countPlan.capacity).toBe(15)
  })
})

describe('supervisor KPIs', () => {
  it('measures record accuracy without counting recounts twice', () => {
    const a = recordAccuracy(s.counts, today, 90)
    expect(a.counted).toBe(15)
    expect(a.wrong).toBe(4)
  })
  it('compares the hit rate of risk-based and random counts', () => {
    const h = hitRates(s.counts, today, 90)
    expect(h.targeted.counted).toBe(12)
    expect(h.random.counted).toBe(2)
    expect(h.targeted.pct!).toBeGreaterThan(h.random.pct!)
  })
  it('ranks root causes for the Pareto chart', () => {
    const c = rootCauses(s.counts, today, 90)
    expect(c[0]).toMatchObject({ cause: 'MISSED_SCAN', n: 2 })
    expect(c.at(-1)!.cumulative).toBe(100)
  })
})
