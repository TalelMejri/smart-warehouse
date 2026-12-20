import { describe, expect, it } from 'vitest'
import { buildDemoState } from '@/data/seed'
import { SHELF_MAP, SHELVES, ZONES, zoneByCode } from '@/data/layout'
import { blockReasons, fifoCheck, fifoPlan, isOnHand, placementIssues, suggestStorage } from '@/rules/stock'
import { evaluateConditions } from '@/rules/alerts'
import { computeKpis } from '@/rules/kpi'
import { abcAnalysis, abcClassMap } from '@/rules/abc'
import { can, nextCode, roleOfCode } from '@/auth/roles'
import { createWarehouse } from '@/stores/warehouse'
import { todayISO } from '@/utils/date'

const s = buildDemoState()
const today = todayISO()
const P = (id: string) => s.products.find((p) => p.id === id)!
const L = (id: string) => s.lots.find((l) => l.id === id)!
/** A fresh, in-memory store per test. */
const store = () => createWarehouse({ source: 'memory' }).api

describe('demonstration data', () => {
  it('meets the minimum volumes of the brief', () => {
    expect(s.products.length).toBeGreaterThanOrEqual(15)
    expect(s.lots.length).toBeGreaterThanOrEqual(25)
    expect(ZONES.length).toBe(7)
    expect(SHELVES.length).toBeGreaterThanOrEqual(20)
    expect(s.events.length).toBeGreaterThanOrEqual(30)
    expect(s.alerts.length).toBeGreaterThanOrEqual(5)
  })
  it('has no receiving, inspection or semi-finished zone any more', () => {
    expect(ZONES.map((z) => z.code)).toEqual(['QCQ', 'RM', 'PCK', 'RET', 'FGA', 'FGB', 'FGC'])
    expect(s.products.some((p) => (p.category as string) === 'SEMI_FINISHED')).toBe(false)
  })
  it('reproduces the example record LOT-001', () => {
    const l = L('LOT-001')
    expect(l.productId).toBe('MP-2026-001')
    expect(l.quantity).toBe(500)
    expect(l.receivedAt.slice(0, 10) <= '2026-10-01').toBe(true)
    expect(l.expiryDate).toBe('2027-10-01')
    expect(l.shelfId).toBe('RM-Z01-S03')
    expect(l.qcStatus).toBe('APPROVED')
  })
  it('has consistent relationships', () => {
    const keys = new Set<string>()
    for (const l of s.lots) {
      expect(s.products.some((p) => p.id === l.productId)).toBe(true)
      if (l.shelfId) expect(SHELF_MAP[l.shelfId], l.shelfId).toBeTruthy()
      if (isOnHand(l) && l.shelfId) {
        const k = `${l.shelfId}#${l.position}`
        expect(keys.has(k), `duplicate position ${k}`).toBe(false)
        keys.add(k)
        // Every stored lot sits in a zone that accepts its product category.
        expect(zoneByCode(SHELF_MAP[l.shelfId].zone).categories, l.id).toContain(P(l.productId).category)
      }
      if (l.parentLotId) expect(s.lots.some((x) => x.id === l.parentLotId)).toBe(true)
    }
    for (const e of s.events) if (e.lotId) expect(s.lots.some((l) => l.id === e.lotId), e.lotId).toBe(true)
    const ids = s.events.map((e) => e.id)
    expect(new Set(ids).size).toBe(ids.length)
    const sorted = [...s.events].sort((a, b) => a.ts.localeCompare(b.ts))
    expect(sorted.map((e) => e.id)).toEqual(s.events.map((e) => e.id))
  })
  it('flags expired lots automatically', () => {
    expect(L('LOT-008').qcStatus).toBe('EXPIRED')
    expect(L('LOT-024').qcStatus).toBe('EXPIRED')
    expect(s.alerts.some((a) => a.type === 'EXPIRED' && a.lotId === 'LOT-008')).toBe(true)
  })
  it('starts with open tasks for QC, storekeepers and shipping', () => {
    const open = s.notifications.filter((n) => n.status === 'OPEN')
    expect(open.filter((n) => n.type === 'QC_REQUIRED').map((n) => n.lotId).sort()).toEqual(['LOT-019', 'LOT-021', 'LOT-030', 'LOT-031'])
    expect(open.find((n) => n.type === 'PUTAWAY')?.lotId).toBe('LOT-037')
    expect(open.find((n) => n.type === 'RETURN')?.lotId).toBe('LOT-029')
    expect(open.some((n) => n.type === 'READY_TO_SHIP' && n.role === 'SHIPPING')).toBe(true)
  })
})

describe('QC gate', () => {
  it('blocks pending, rejected and expired lots', () => {
    expect(blockReasons(L('LOT-021'), P('PF-2026-001'), today, 'DISPATCH')).toContain('PENDING_QC')
    expect(blockReasons(L('LOT-029'), P('MP-2026-002'), today, 'PICK')).toContain('REJECTED')
    expect(blockReasons(L('LOT-008'), P('MP-2026-004'), today, 'PICK')).toContain('EXPIRED')
    expect(blockReasons(L('LOT-014'), P('EM-2026-002'), today, 'PICK')).toContain('NO_LOCATION')
    expect(blockReasons(L('LOT-020'), P('PF-2026-001'), today, 'DISPATCH')).toEqual([])
  })
  it('separates dispatch (finished goods) from production picking', () => {
    expect(blockReasons(L('LOT-001'), P('MP-2026-001'), today, 'DISPATCH')).toContain('WRONG_FLOW')
  })
})

describe('FIFO', () => {
  const plan = fifoPlan(s.lots.filter((l) => l.productId === 'MP-2026-001'), P('MP-2026-001'), 400, today, 'PICK')
  it('recommends the oldest eligible lot first and skips pending lots', () => {
    expect(plan.eligibleOrder).toEqual(['LOT-002', 'LOT-001', 'LOT-003'])
    expect(plan.lines.find((x) => x.lot.id === 'LOT-030')?.eligible).toBe(false)
    expect(plan.lines.find((x) => x.lot.id === 'LOT-002')?.allocate).toBe(320)
    expect(plan.lines.find((x) => x.lot.id === 'LOT-001')?.allocate).toBe(80)
  })
  it('detects picking a newer lot as a violation', () => {
    expect(fifoCheck(plan, 'LOT-003')).toMatchObject({ violation: true, recommendedLotId: 'LOT-002' })
    expect(fifoCheck(plan, 'LOT-002').violation).toBe(false)
  })
})

describe('placement rules', () => {
  it('rejects wrong zone and occupied positions', () => {
    expect(placementIssues(L('LOT-001'), P('MP-2026-001'), 'FGA-Z01-S04', 2, s.lots, today)).toContain('ZONE_CATEGORY')
    expect(placementIssues(L('LOT-030'), P('MP-2026-001'), 'RM-Z03-S04', 2, s.lots, today)).toContain('ZONE_QC')
    expect(placementIssues(L('LOT-003'), P('MP-2026-001'), 'RM-Z01-S01', 1, s.lots, today)).toContain('OCCUPIED')
    expect(placementIssues(L('LOT-003'), P('MP-2026-001'), 'RM-Z01-S01', 2, s.lots, today)).toEqual([])
  })
})

describe('ABC slotting (rotation)', () => {
  const rows = abcAnalysis(s.products, s.events, today)
  const cls = abcClassMap(rows)
  it('classifies finished goods with the 80 / 95 % cumulative thresholds', () => {
    expect(rows.filter((r) => r.cls === 'A').map((r) => r.productId)).toEqual(['PF-2026-001', 'PF-2026-002', 'PF-2026-003', 'PF-2026-004'])
    expect(rows.filter((r) => r.cls === 'B').map((r) => r.productId)).toEqual(['PF-2026-005', 'PF-2026-006', 'PF-2026-007'])
    expect(rows.filter((r) => r.cls === 'C').map((r) => r.productId)).toEqual(['PF-2026-008', 'PF-2026-009', 'PF-2026-010'])
    expect(rows.at(-1)?.cumulative).toBeCloseTo(100, 5)
  })
  it('counts dispatches recorded in the app on top of the ERP history', () => {
    expect(rows.find((r) => r.productId === 'PF-2026-001')).toMatchObject({ baseline: 1200, live: 2 })
  })
  it('starts new products in class B', () => {
    const wh = store()
    const p = wh.registerProduct({ name: 'Membrane test', category: 'FINISHED', unit: 'roll', supplier: 'In-house production', minStock: 0, shelfLifeDays: null }, 'SUP-01').data!
    expect(wh.abcClass(p.id)).toBe('B')
  })
  it('suggests the zone of the class, nearest door first, with overflow', () => {
    expect(suggestStorage(L('LOT-037'), P('PF-2026-003'), cls['PF-2026-003'], s.lots, today)).toMatchObject({ zone: 'FGA', shelf: 'FGA-Z01-S03', position: 2 })
    expect(suggestStorage(L('LOT-029'), P('MP-2026-002'), 'B', s.lots, today)?.zone).toBe('RET')
    expect(suggestStorage(L('LOT-001'), P('MP-2026-001'), 'B', s.lots.filter((l) => l.id !== 'LOT-001'), today)?.zone).toBe('RM')
  })
})

describe('roles', () => {
  it('derives the role from the operator code', () => {
    expect(roleOfCode('QC-02')).toBe('QC_INSPECTOR')
    expect(roleOfCode('WH-01')).toBe('STOREKEEPER')
    expect(roleOfCode('PRD-01')).toBe('PRODUCTION')
    expect(roleOfCode('SHP-01')).toBe('SHIPPING')
    expect(roleOfCode('SUP-01')).toBe('SUPERVISOR')
    expect(nextCode('QC_INSPECTOR', ['QC-01', 'QC-02', 'WH-01'])).toBe('QC-03')
  })
  it('restricts each operation to its roles', () => {
    expect(can('PRODUCTION', 'pick')).toBe(true)
    expect(can('STOREKEEPER', 'pick')).toBe(false)
    expect(can('SHIPPING', 'dispatch')).toBe(true)
    expect(can('PRODUCTION', 'dispatch')).toBe(false)
    expect(can('QC_INSPECTOR', 'putaway')).toBe(false)
    expect(can('SUPERVISOR', 'employees')).toBe(true)
  })
  it('refuses operations outside the role in the store', () => {
    const wh = store()
    expect(wh.productionPick({ productId: 'MP-2026-001', quantity: 10 }, 'WH-01').code).toBe('roleRequired')
    expect(wh.exitStock({ lotId: 'LOT-020', quantity: 1, type: 'DISPATCH' }, 'PRD-01').code).toBe('roleRequired')
    expect(wh.moveLot('LOT-020', 'FGA-Z01-S03', 2, 'PRD-01').code).toBe('roleRequired')
    expect(wh.moveLot('LOT-001', 'RM-Z01-S01', 2, 'SHP-01').code).toBe('roleRequired')
  })
})

describe('alert engine', () => {
  it('raises the expected rule-based alerts', () => {
    const c = evaluateConditions(s.products, s.lots, s.settings, today)
    const types = new Set(c.map((x) => x.type))
    for (const t of ['EXPIRED', 'EXPIRING_SOON', 'LOW_STOCK', 'MISSING_LOCATION', 'PENDING_QC', 'REJECTED']) expect(types.has(t as never), t).toBe(true)
    expect(c.find((x) => x.lotId === 'LOT-006')?.severity).toBe('CRITICAL')
  })
  it('KPIs are computed from state', () => {
    const k = computeKpis(s.lots, s.events, s.alerts, s.counts, [], today)
    expect(k.qcCompliance).toBe(100)
    expect(k.expiryDetection).toBe(100)
    expect(k.occupancy).toBeGreaterThan(0)
    expect(k.inventoryAccuracy).toBeCloseTo(73.33, 1)
  })
})

describe('store operations and task notifications', () => {
  it('receipt → QC → put-away by ABC → ready to ship, with a notification at each hand-over', () => {
    const wh = store()
    const r = wh.receiveLot({ productId: 'PF-2026-002', quantity: 25, expiryDate: null }, 'PRD-01')
    expect(r.ok).toBe(true)
    const id = r.data!.id
    expect(wh.lot(id)!.shelfId?.startsWith('QCQ')).toBe(true)
    expect(wh.notifications.find((n) => n.lotId === id && n.type === 'QC_REQUIRED')).toMatchObject({ role: 'QC_INSPECTOR', status: 'OPEN' })

    const d1 = wh.exitStock({ lotId: id, quantity: 10, type: 'DISPATCH', reference: 'CV-T' }, 'SHP-01')
    expect(d1).toMatchObject({ ok: false, code: 'dispatchBlocked' })
    expect(d1.reasons).toContain('PENDING_QC')
    expect(wh.qcDecision(id, 'APPROVED', 'WH-01', '').code).toBe('qcRoleRequired')
    expect(wh.qcDecision(id, 'APPROVED', 'QC-01', '').ok).toBe(true)
    expect(wh.notifications.find((n) => n.lotId === id && n.type === 'QC_REQUIRED')?.status).toBe('DONE')
    const task = wh.notifications.find((n) => n.lotId === id && n.type === 'PUTAWAY')!
    expect(task).toMatchObject({ role: 'STOREKEEPER', status: 'OPEN' })
    expect(task.params.zone).toBe('FGA')

    expect(wh.putAway(id, 'QC-01').code).toBe('roleRequired')
    expect(wh.putAway(id, 'WH-01').ok).toBe(true)
    expect(wh.lot(id)!.shelfId?.startsWith('FGA')).toBe(true)
    expect(wh.notifications.find((n) => n.id === task.id)?.status).toBe('DONE')
    expect(wh.notifications.find((n) => n.lotId === id && n.type === 'READY_TO_SHIP')).toMatchObject({ role: 'SHIPPING', status: 'OPEN' })

    // An older approved lot of the same product exists → FIFO warning first
    expect(wh.exitStock({ lotId: id, quantity: 10, type: 'DISPATCH', reference: 'CV-T' }, 'SHP-01').code).toBe('fifoWarning')
    const d3 = wh.exitStock({ lotId: id, quantity: 10, type: 'DISPATCH', reference: 'CV-T', overrideReason: 'Customer requested this lot' }, 'SHP-01')
    expect(d3.ok).toBe(true)
    expect(wh.lot(id)!.quantity).toBe(15)
    expect(wh.notifications.find((n) => n.lotId === id && n.type === 'READY_TO_SHIP')?.status).toBe('DONE')
    expect(wh.events.some((e) => e.type === 'BLOCKED' && e.lotId === id)).toBe(true)
  })
  it('rejected lots are sent to returns by the storekeeper', () => {
    const wh = store()
    expect(wh.qcDecision('LOT-030', 'REJECTED', 'QC-02', 'Granulometry out of spec').ok).toBe(true)
    expect(wh.notifications.find((n) => n.lotId === 'LOT-030' && n.type === 'RETURN')?.status).toBe('OPEN')
    expect(wh.putAway('LOT-030', 'WH-02').ok).toBe(true)
    expect(wh.lot('LOT-030')!.shelfId?.startsWith('RET')).toBe(true)
  })
  it('prevents over-picking and records discrepancies with authorized adjustment', () => {
    const wh = store()
    expect(wh.productionPick({ productId: 'MP-2026-004', quantity: 9999 }, 'PRD-01').code).toBe('insufficientStock')
    const ok = wh.productionPick({ productId: 'MP-2026-001', quantity: 100, reference: 'OF-T' }, 'PRD-01')
    expect(ok.ok).toBe(true)
    expect(wh.lot('LOT-002')!.quantity).toBe(220)
    // Blind count finds a difference → a second operator must recount before a supervisor can adjust.
    expect(wh.cycleCount('LOT-010', 39, 'WH-02').code).toBe('countDiscrepancy')
    expect(wh.cycleCount('LOT-010', 39, 'WH-02').code).toBe('recountOtherOperator')
    expect(wh.adjustStock('LOT-010', 39, 'MISSED_SCAN', '', 'SUP-01').code).toBe('recountRequired')
    expect(wh.cycleCount('LOT-010', 39, 'WH-01').code).toBe('countConfirmed')
    expect(wh.cycleCount('LOT-010', 39, 'SUP-01').code).toBe('awaitingAdjustment')
    expect(wh.adjustStock('LOT-010', 39, 'MISSED_SCAN', '', 'WH-02').code).toBe('adjustRoleRequired')
    expect(wh.adjustStock('LOT-010', 39, '', '', 'SUP-01').code).toBe('causeRequired')
    expect(wh.adjustStock('LOT-010', 39, 'OTHER', ' ', 'SUP-01').code).toBe('reasonRequired')
    expect(wh.adjustStock('LOT-010', 39, 'DAMAGE', 'Crushed roll', 'SUP-01').ok).toBe(true)
    expect(wh.lot('LOT-010')!.quantity).toBe(39)
    const adjusted = wh.state.counts.filter((c) => c.lotId === 'LOT-010' && c.status === 'ADJUSTED')
    expect(adjusted).toHaveLength(2)
    expect(adjusted.every((c) => c.cause === 'DAMAGE')).toBe(true)
    expect(wh.events.at(-1)!.reason).toBe('§cause.DAMAGE | Crushed roll')
    expect(wh.alerts.filter((a) => a.type === 'STOCK_DISCREPANCY' && a.lotId === 'LOT-010' && a.status === 'OPEN')).toHaveLength(0)
  })
  it('clears a discrepancy when the recount by another operator matches the system (counting error)', () => {
    const wh = store()
    expect(wh.cycleCount('LOT-013', 5000, 'WH-01').code).toBe('recountCleared')
    const counts = wh.state.counts.filter((c) => c.lotId === 'LOT-013')
    expect(counts.map((c) => c.status)).toEqual(['CLEARED', 'MATCH'])
    expect(counts[1].trigger).toBe('RECOUNT')
    const alert = wh.alerts.find((a) => a.type === 'STOCK_DISCREPANCY' && a.lotId === 'LOT-013')!
    expect(alert.status).toBe('RESOLVED')
    expect(alert.resolution).toBe('AUTO')
    expect(wh.lot('LOT-013')!.quantity).toBe(5000)
  })
})
