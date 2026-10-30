import { describe, expect, it, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { buildDemoState } from '@/data/seed'
import { SHELF_MAP, SHELVES, ZONES } from '@/data/layout'
import { blockReasons, fifoCheck, fifoPlan, isOnHand, placementIssues } from '@/rules/stock'
import { evaluateConditions } from '@/rules/alerts'
import { computeKpis } from '@/rules/kpi'
import { useWarehouseStore } from '@/stores/warehouse'
import { todayISO } from '@/utils/date'

const s = buildDemoState()
const today = todayISO()
const P = (id: string) => s.products.find((p) => p.id === id)!
const L = (id: string) => s.lots.find((l) => l.id === id)!

describe('demonstration data', () => {
  it('meets the minimum volumes of the brief', () => {
    expect(s.products.length).toBeGreaterThanOrEqual(15)
    expect(s.lots.length).toBeGreaterThanOrEqual(25)
    expect(ZONES.length).toBeGreaterThanOrEqual(8)
    expect(SHELVES.length).toBeGreaterThanOrEqual(20)
    expect(s.events.length).toBeGreaterThanOrEqual(30)
    expect(s.alerts.length).toBeGreaterThanOrEqual(5)
  })
  it('reproduces the example record LOT-001', () => {
    const l = L('LOT-001')
    expect(l.productId).toBe('MP-2026-001')
    expect(P('MP-2026-001').name).toBe('Industrial Raw Material A')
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
      if (l.shelfId) expect(SHELF_MAP[l.shelfId]).toBeTruthy()
      if (isOnHand(l) && l.shelfId) {
        const k = `${l.shelfId}#${l.position}`
        expect(keys.has(k), `duplicate position ${k}`).toBe(false)
        keys.add(k)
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
    expect(placementIssues(L('LOT-001'), P('MP-2026-001'), 'FG-Z03-S04', 1, s.lots, today)).toContain('ZONE_CATEGORY')
    expect(placementIssues(L('LOT-030'), P('MP-2026-001'), 'RM-Z03-S04', 2, s.lots, today)).toContain('ZONE_QC')
    expect(placementIssues(L('LOT-003'), P('MP-2026-001'), 'RM-Z01-S01', 1, s.lots, today)).toContain('OCCUPIED')
    expect(placementIssues(L('LOT-003'), P('MP-2026-001'), 'RM-Z01-S01', 2, s.lots, today)).toEqual([])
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
    expect(k.inventoryAccuracy).toBeCloseTo(66.67, 1)
  })
})

describe('store operations (scenario A, D)', () => {
  beforeEach(() => setActivePinia(createPinia()))
  it('blocks dispatch before QC approval, allows it after', () => {
    const wh = useWarehouseStore()
    const r = wh.receiveLot({ productId: 'PF-2026-002', quantity: 25, zone: 'QCQ', expiryDate: null }, 'REC-01')
    expect(r.ok).toBe(true)
    const id = r.data!.id
    const d1 = wh.exitStock({ lotId: id, quantity: 10, type: 'DISPATCH', reference: 'SO-T' }, 'SHP-01')
    expect(d1).toMatchObject({ ok: false, code: 'dispatchBlocked' })
    expect(d1.reasons).toContain('PENDING_QC')
    expect(wh.qcDecision(id, 'APPROVED', 'WH-01', '').code).toBe('qcRoleRequired')
    expect(wh.qcDecision(id, 'APPROVED', 'QC-01', '').ok).toBe(true)
    // An older approved lot of the same product exists → FIFO warning first
    const d2 = wh.exitStock({ lotId: id, quantity: 10, type: 'DISPATCH', reference: 'SO-T' }, 'SHP-01')
    expect(d2.code).toBe('fifoWarning')
    const d3 = wh.exitStock({ lotId: id, quantity: 10, type: 'DISPATCH', reference: 'SO-T', overrideReason: 'Customer requested this lot' }, 'SHP-01')
    expect(d3.ok).toBe(true)
    expect(wh.lot(id)!.quantity).toBe(15)
    expect(wh.events.some((e) => e.type === 'BLOCKED' && e.lotId === id)).toBe(true)
  })
  it('prevents over-picking and records discrepancies with authorized adjustment', () => {
    const wh = useWarehouseStore()
    expect(wh.productionPick({ productId: 'MP-2026-004', quantity: 9999 }, 'WH-01').code).toBe('insufficientStock')
    const ok = wh.productionPick({ productId: 'MP-2026-001', quantity: 100, reference: 'MO-T' }, 'WH-01')
    expect(ok.ok).toBe(true)
    expect(wh.lot('LOT-002')!.quantity).toBe(220)
    const c = wh.cycleCount('LOT-010', 390, 'WH-02')
    expect(c.code).toBe('countDiscrepancy')
    expect(wh.adjustStock('LOT-010', 390, 'count', 'WH-02').code).toBe('adjustRoleRequired')
    expect(wh.adjustStock('LOT-010', 390, 'Count confirmed', 'SUP-01').ok).toBe(true)
    expect(wh.alerts.filter((a) => a.type === 'STOCK_DISCREPANCY' && a.lotId === 'LOT-010' && a.status === 'OPEN')).toHaveLength(0)
  })
})
