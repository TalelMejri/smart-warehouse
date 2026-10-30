/**
 * DEMONSTRATION DATA generator.
 * Everything here is fictitious and generated relative to the moment of (re)seeding,
 * so expiry scenarios (expired / critical / warning) stay consistent whatever the demo date.
 * Product LOT-001 reproduces the example record given in the challenge brief.
 */
import type { EventType, Lot, Product, QcStatus, Settings, WarehouseEvent, WarehouseState } from '@/models/types'
import { EXTERNAL } from './layout'
import { addDays, addHours, stampDaysAgo, toDateISO } from '@/utils/date'
import { runRules, type EventInput } from '@/services/engine'

export const STATE_VERSION = 3

export const DEFAULT_SETTINGS: Settings = {
  expiryCriticalDays: 7,
  expiryWarningDays: 30,
  pendingQcMaxHours: 48,
  qrBaseUrl: '',
}

const INHOUSE = 'In-house production'

const PRODUCTS: Omit<Product, 'createdAt'>[] = [
  { id: 'MP-2026-001', name: 'Industrial Raw Material A', category: 'RAW_MATERIAL', unit: 'kg', supplier: 'Alpha Industrial Supplies', minStock: 300, shelfLifeDays: 365 },
  { id: 'MP-2026-002', name: 'Polypropylene Granules PP-H', category: 'RAW_MATERIAL', unit: 'kg', supplier: 'Beta Polymers', minStock: 400, shelfLifeDays: 540 },
  { id: 'MP-2026-003', name: 'Epoxy Resin ER-200', category: 'RAW_MATERIAL', unit: 'kg', supplier: 'Gamma Chemicals', minStock: 100, shelfLifeDays: 180 },
  { id: 'MP-2026-004', name: 'Curing Hardener H-45', category: 'RAW_MATERIAL', unit: 'kg', supplier: 'Gamma Chemicals', minStock: 50, shelfLifeDays: 120 },
  { id: 'MP-2026-005', name: 'Cold-Rolled Steel Sheet DC01', category: 'RAW_MATERIAL', unit: 'pcs', supplier: 'Delta Metals', minStock: 200, shelfLifeDays: null },
  { id: 'MP-2026-006', name: 'Industrial Adhesive AD-7', category: 'RAW_MATERIAL', unit: 'L', supplier: 'Gamma Chemicals', minStock: 40, shelfLifeDays: 90 },
  { id: 'MP-2026-007', name: 'Color Masterbatch Green', category: 'RAW_MATERIAL', unit: 'kg', supplier: 'Beta Polymers', minStock: 60, shelfLifeDays: 365 },
  { id: 'EM-2026-001', name: 'Corrugated Carton 40x30', category: 'PACKAGING', unit: 'pcs', supplier: 'Epsilon Packaging', minStock: 500, shelfLifeDays: null },
  { id: 'EM-2026-002', name: 'Stretch Film Roll 500 mm', category: 'PACKAGING', unit: 'roll', supplier: 'Epsilon Packaging', minStock: 20, shelfLifeDays: null },
  { id: 'SF-2026-001', name: 'Molded Housing Shell', category: 'SEMI_FINISHED', unit: 'pcs', supplier: INHOUSE, minStock: 150, shelfLifeDays: null },
  { id: 'SF-2026-002', name: 'Coated Steel Bracket', category: 'SEMI_FINISHED', unit: 'pcs', supplier: INHOUSE, minStock: 200, shelfLifeDays: null },
  { id: 'SF-2026-003', name: 'Resin Pre-mix Batch', category: 'SEMI_FINISHED', unit: 'kg', supplier: INHOUSE, minStock: 50, shelfLifeDays: 30 },
  { id: 'PF-2026-001', name: 'Control Box Assembly CB-10', category: 'FINISHED', unit: 'pcs', supplier: INHOUSE, minStock: 50, shelfLifeDays: null },
  { id: 'PF-2026-002', name: 'Sealed Junction Enclosure JE-4', category: 'FINISHED', unit: 'pcs', supplier: INHOUSE, minStock: 40, shelfLifeDays: null },
  { id: 'PF-2026-003', name: 'Protective Coating Kit PC-2', category: 'FINISHED', unit: 'pcs', supplier: INHOUSE, minStock: 30, shelfLifeDays: 365 },
  { id: 'PF-2026-004', name: 'Mounting Rail Set MR-1', category: 'FINISHED', unit: 'pcs', supplier: INHOUSE, minStock: 60, shelfLifeDays: null },
]

type Step =
  | { kind: 'transfer'; from: [string, number]; daysAgo: number; reason: string }
  | { kind: 'pick'; sub: string; qty: number; mo: string; daysAgo: number; staged?: [string, number]; overrideOf?: string }
  | { kind: 'dispatch'; qty: number; so: string; daysAgo: number; full?: boolean }

interface SeedLot {
  id: string
  product: string
  qty: number
  /** Days ago received, or an absolute YYYY-MM-DD date. */
  rd: number | string
  hour?: number
  /** Expiry: days from today, absolute date, or undefined = shelf life from receipt. */
  exp?: number | string | null
  loc: [string, number] | null
  qc: QcStatus
  stage: 'REC' | 'INS' | 'QCQ' | 'STORED'
  steps?: Step[]
  note?: string
  ref?: string
}

const LOTS: SeedLot[] = [
  // Raw materials — LOT-001 is the reference record from the brief.
  { id: 'LOT-001', product: 'MP-2026-001', qty: 500, rd: '2026-10-01', hour: 8, exp: '2027-10-01', loc: ['RM-Z01-S03', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0912',
    steps: [
      { kind: 'transfer', from: ['RM-Z01-S01', 2], daysAgo: 18, reason: '§reorganization' },
      { kind: 'pick', sub: 'LOT-001.1', qty: 120, mo: 'MO-2026-0398', daysAgo: 9 },
    ] },
  { id: 'LOT-002', product: 'MP-2026-001', qty: 320, rd: 62, exp: 303, loc: ['RM-Z01-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0731',
    steps: [{ kind: 'pick', sub: 'LOT-002.1', qty: 80, mo: 'MO-2026-0412', daysAgo: 0, staged: ['PCK-Z01-S01', 1] }] },
  { id: 'LOT-003', product: 'MP-2026-001', qty: 260, rd: 8, exp: 357, loc: ['RM-Z01-S04', 2], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-1008' },
  { id: 'LOT-004', product: 'MP-2026-002', qty: 800, rd: 40, exp: 500, loc: ['RM-Z02-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0820' },
  { id: 'LOT-005', product: 'MP-2026-002', qty: 650, rd: 12, exp: 528, loc: ['RM-Z02-S01', 2], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0987',
    steps: [{ kind: 'pick', sub: 'LOT-005.1', qty: 50, mo: 'MO-2026-0405', daysAgo: 5, overrideOf: 'LOT-004' }] },
  { id: 'LOT-006', product: 'MP-2026-003', qty: 120, rd: 150, exp: 5, loc: ['RM-Z02-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0455' },
  { id: 'LOT-007', product: 'MP-2026-003', qty: 90, rd: 30, exp: 150, loc: ['RM-Z02-S02', 2], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0899' },
  { id: 'LOT-008', product: 'MP-2026-004', qty: 35, rd: 125, exp: -4, loc: ['RM-Z02-S03', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0530' },
  { id: 'LOT-009', product: 'MP-2026-004', qty: 25, rd: 20, exp: 100, loc: ['RM-Z02-S03', 2], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0950' },
  { id: 'LOT-010', product: 'MP-2026-005', qty: 400, rd: 45, exp: null, loc: ['RM-Z03-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0802' },
  { id: 'LOT-011', product: 'MP-2026-006', qty: 18, rd: 70, exp: 20, loc: ['RM-Z03-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0688' },
  { id: 'LOT-012', product: 'MP-2026-007', qty: 140, rd: 33, exp: 330, loc: ['RM-Z03-S03', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0874' },
  { id: 'LOT-013', product: 'EM-2026-001', qty: 1200, rd: 25, exp: null, loc: ['RM-Z03-S04', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0921' },
  { id: 'LOT-014', product: 'EM-2026-002', qty: 12, rd: 50, exp: null, loc: null, qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0766', note: '§outdoorNote' },
  // Semi-finished
  { id: 'LOT-015', product: 'SF-2026-001', qty: 380, rd: 10, exp: null, loc: ['SF-Z01-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0399' },
  { id: 'LOT-016', product: 'SF-2026-002', qty: 520, rd: 18, exp: null, loc: ['SF-Z01-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0391' },
  { id: 'LOT-017', product: 'SF-2026-003', qty: 60, rd: 24, exp: 6, loc: ['SF-Z02-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0386' },
  { id: 'LOT-018', product: 'SF-2026-003', qty: 45, rd: 3, exp: 27, loc: ['SF-Z02-S01', 2], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0409' },
  { id: 'LOT-019', product: 'SF-2026-002', qty: 200, rd: 1, hour: 16, exp: null, loc: ['QCQ-Z01-S02', 1], qc: 'PENDING_QC', stage: 'QCQ', ref: 'MO-2026-0410' },
  // Finished products
  { id: 'LOT-020', product: 'PF-2026-001', qty: 85, rd: 14, exp: null, loc: ['FG-Z01-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0395',
    steps: [{ kind: 'dispatch', qty: 30, so: 'SO-2026-0187', daysAgo: 6 }] },
  { id: 'LOT-021', product: 'PF-2026-001', qty: 60, rd: 2, hour: 14, exp: null, loc: ['QCQ-Z01-S01', 1], qc: 'PENDING_QC', stage: 'QCQ', ref: 'MO-2026-0407' },
  { id: 'LOT-022', product: 'PF-2026-002', qty: 70, rd: 21, exp: null, loc: ['FG-Z01-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0388' },
  { id: 'LOT-023', product: 'PF-2026-002', qty: 40, rd: 6, exp: null, loc: ['FG-Z02-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0403' },
  { id: 'LOT-024', product: 'PF-2026-003', qty: 48, rd: 90, exp: -12, loc: ['FG-Z02-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0302' },
  { id: 'LOT-025', product: 'PF-2026-003', qty: 36, rd: 15, exp: 350, loc: ['FG-Z02-S02', 2], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0394' },
  { id: 'LOT-026', product: 'PF-2026-004', qty: 150, rd: 35, exp: null, loc: ['FG-Z03-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0377',
    steps: [{ kind: 'dispatch', qty: 50, so: 'SO-2026-0179', daysAgo: 11 }] },
  { id: 'LOT-027', product: 'PF-2026-004', qty: 90, rd: 9, exp: null, loc: ['FG-Z03-S01', 2], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0401' },
  // Rejected
  { id: 'LOT-028', product: 'MP-2026-006', qty: 30, rd: 5, exp: 85, loc: ['RET-Z01-S01', 1], qc: 'REJECTED', stage: 'STORED', ref: 'BL-26-1011' },
  { id: 'LOT-029', product: 'MP-2026-002', qty: 500, rd: 4, exp: 536, loc: ['QCQ-Z02-S01', 1], qc: 'REJECTED', stage: 'QCQ', ref: 'BL-26-1015' },
  // Arrived today
  { id: 'LOT-030', product: 'MP-2026-001', qty: 400, rd: 0, exp: 365, loc: ['REC-Z01-S01', 1], qc: 'PENDING_QC', stage: 'REC', ref: 'BL-26-1031' },
  { id: 'LOT-031', product: 'EM-2026-001', qty: 2000, rd: 0, exp: null, loc: ['INS-Z01-S01', 1], qc: 'PENDING_QC', stage: 'INS', ref: 'BL-26-1032' },
  // Fully dispatched (history only)
  { id: 'LOT-032', product: 'PF-2026-001', qty: 0, rd: 40, exp: null, loc: ['FG-Z01-S03', 1], qc: 'APPROVED', stage: 'STORED', ref: 'MO-2026-0362',
    steps: [{ kind: 'dispatch', qty: 100, so: 'SO-2026-0171', daysAgo: 27, full: true }] },
]

const fin = (iso: string, now: Date) => (new Date(iso).getTime() > now.getTime() - 15 * 60_000 ? new Date(now.getTime() - 25 * 60_000).toISOString() : iso)

export function buildDemoState(now = new Date()): WarehouseState {
  const today = toDateISO(now)
  const s: WarehouseState = {
    version: STATE_VERSION,
    seededAt: now.toISOString(),
    products: PRODUCTS.map((p) => ({ ...p, createdAt: stampDaysAgo(200, 9, 0, now) })),
    lots: [],
    events: [],
    alerts: [],
    counts: [],
    settings: { ...DEFAULT_SETTINGS },
    locateTimesMs: [],
    counters: { event: 0, lot: 32, alert: 0, count: 0 },
    kpiStart: null,
  }
  const raw: Omit<WarehouseEvent, 'id'>[] = []
  const ev = (e: EventInput & { ts: string }) =>
    raw.push({
      ts: fin(e.ts, now), type: e.type as EventType, operatorId: e.operatorId, productId: e.productId ?? null, lotId: e.lotId ?? null,
      from: e.from ?? null, to: e.to ?? null, quantity: e.quantity ?? null, previousValue: e.previousValue ?? null,
      newValue: e.newValue ?? null, reason: e.reason ?? null, reference: e.reference ?? null, status: e.status ?? 'COMPLETED', exportedAt: null,
    })
  const loc = (l: [string, number] | null) => (l ? `${l[0]}-P${l[1]}` : null)
  const productOf = (id: string) => s.products.find((p) => p.id === id)!
  let qcToggle = 0

  for (const sl of LOTS) {
    const p = productOf(sl.product)
    const inHouse = p.supplier === INHOUSE
    let t0: string
    if (typeof sl.rd === 'string') {
      const [y, m, d] = sl.rd.split('-').map(Number)
      t0 = new Date(y, m - 1, d, sl.hour ?? 8, 30).toISOString()
    } else if (sl.rd === 0) {
      t0 = new Date(now.getTime() - (sl.stage === 'INS' ? 2.5 : 1.5) * 3_600_000).toISOString()
    } else {
      t0 = stampDaysAgo(sl.rd, sl.hour ?? 8, 15 + (sl.id.charCodeAt(6) % 40), now)
    }
    const recvDate = toDateISO(new Date(t0))
    const expiry =
      sl.exp === null ? null : typeof sl.exp === 'string' ? sl.exp : typeof sl.exp === 'number' ? addDays(today, sl.exp) : p.shelfLifeDays ? addDays(recvDate, p.shelfLifeDays) : null
    const steps = sl.steps ?? []
    const consumed = steps.reduce((sum, st) => sum + (st.kind === 'pick' || st.kind === 'dispatch' ? st.qty : 0), 0)
    const initial = sl.qty + consumed
    const qcBy = ++qcToggle % 2 ? 'QC-01' : 'QC-02'
    const recShelf: [string, number] = [`REC-Z01-S0${(qcToggle % 3) + 1}`, 1]
    const qcqShelf: [string, number] = sl.stage === 'QCQ' && sl.loc ? sl.loc : [`QCQ-Z02-S0${(qcToggle % 2) + 1}`, 2]
    const firstStorage = (steps.find((x) => x.kind === 'transfer') as Extract<Step, { kind: 'transfer' }> | undefined)?.from ?? sl.loc

    const lot: Lot = {
      id: sl.id, lotNumber: sl.id, productId: p.id, supplier: p.supplier, receivedAt: t0,
      manufacturedAt: inHouse ? recvDate : addDays(recvDate, -20 - (qcToggle % 15)),
      expiryDate: expiry, quantity: sl.qty, initialQuantity: initial,
      shelfId: sl.loc?.[0] ?? null, position: sl.loc?.[1] ?? null, qcStatus: sl.qc,
      stockStatus: sl.qty === 0 ? 'DISPATCHED' : 'IN_STOCK', parentLotId: null,
      qcBy: null, qcAt: null, reference: sl.ref ?? null, note: sl.note ?? null,
    }
    const base = { productId: p.id, lotId: lot.id }

    // Receiving
    ev({ ...base, ts: t0, type: 'RECEIPT', operatorId: inHouse ? 'PRD-01' : 'REC-01',
      from: inHouse ? EXTERNAL.PRODUCTION_LINE : EXTERNAL.SUPPLIER,
      to: inHouse ? loc(qcqShelf) : loc(sl.stage === 'REC' ? sl.loc : recShelf), quantity: initial,
      newValue: 'PENDING_QC', reference: sl.ref ?? null, reason: inHouse ? '§inHouseOutput' : null })
    if (sl.stage === 'REC') { s.lots.push(lot); continue }

    // Inspection (supplier deliveries)
    if (!inHouse) {
      const insTo = sl.stage === 'INS' ? sl.loc : (['INS-Z01-S01', 2] as [string, number])
      ev({ ...base, ts: addHours(t0, sl.stage === 'INS' ? 0.5 : 1.5), type: 'INSPECTION', operatorId: 'REC-01', from: loc(recShelf), to: loc(insTo), quantity: initial, newValue: 'CONFORM', reason: '§inspectionConform' })
      if (sl.stage === 'INS') { s.lots.push(lot); continue }
      ev({ ...base, ts: addHours(t0, 2), type: 'TRANSFER', operatorId: 'WH-02', from: loc(insTo), to: loc(qcqShelf), quantity: initial, reason: '§toQuarantine' })
    }
    if (sl.stage === 'QCQ' && sl.qc === 'PENDING_QC') { s.lots.push(lot); continue }

    // QC decision
    const qcTs = addHours(t0, inHouse ? 3 : 5)
    const decision = sl.qc === 'REJECTED' ? 'REJECTED' : 'APPROVED'
    ev({ ...base, ts: qcTs, type: 'QC_DECISION', operatorId: qcBy, from: loc(qcqShelf), to: loc(qcqShelf), quantity: initial, previousValue: 'PENDING_QC', newValue: decision, reason: decision === 'APPROVED' ? '§qcConform' : '§qcNonConform' })
    lot.qcBy = qcBy
    lot.qcAt = fin(qcTs, now)
    if (sl.stage === 'QCQ') { s.lots.push(lot); continue }

    // Storage
    const putTo = decision === 'REJECTED' ? sl.loc : firstStorage
    ev({ ...base, ts: addHours(t0, inHouse ? 5 : 7), type: 'PUTAWAY', operatorId: 'WH-01', from: loc(qcqShelf), to: putTo ? loc(putTo) : null, quantity: initial, reason: putTo ? (decision === 'REJECTED' ? '§toReturns' : '§putaway') : '§outdoorNote', status: putTo ? 'COMPLETED' : 'WARNING' })

    let qtyNow = initial
    let currentLoc = putTo
    for (const st of steps) {
      if (st.kind === 'transfer') {
        ev({ ...base, ts: stampDaysAgo(st.daysAgo, 10, 20, now), type: 'TRANSFER', operatorId: 'WH-02', from: loc(st.from), to: loc(sl.loc), quantity: qtyNow, reason: st.reason })
        currentLoc = sl.loc
      } else if (st.kind === 'pick') {
        const ts = st.daysAgo === 0 ? new Date(now.getTime() - 50 * 60_000).toISOString() : stampDaysAgo(st.daysAgo, 7, 40, now)
        if (st.overrideOf) {
          ev({ ...base, ts, type: 'FIFO_OVERRIDE', operatorId: 'WH-01', from: loc(currentLoc), to: null, quantity: st.qty, previousValue: st.overrideOf, newValue: lot.id, reason: '§fifoBlockedAccess', reference: st.mo, status: 'WARNING' })
        }
        const stagedAt = st.staged ?? ['PCK-Z01-S04', 2]
        ev({ ...base, lotId: st.sub, ts, type: 'PRODUCTION_PICK', operatorId: 'WH-01', from: loc(currentLoc), to: loc(stagedAt as [string, number]), quantity: st.qty, previousValue: String(qtyNow), newValue: String(qtyNow - st.qty), reference: st.mo, reason: '§productionRequest' })
        qtyNow -= st.qty
        const sub: Lot = { ...lot, id: st.sub, quantity: st.staged ? st.qty : 0, initialQuantity: st.qty, shelfId: st.staged?.[0] ?? null, position: st.staged?.[1] ?? null, stockStatus: st.staged ? 'STAGED' : 'CONSUMED', parentLotId: lot.id, reference: st.mo, note: null }
        if (!st.staged) {
          ev({ ...base, lotId: st.sub, ts: addHours(ts, 1.5), type: 'PRODUCTION_SUPPLY', operatorId: 'PRD-01', from: loc(stagedAt as [string, number]), to: EXTERNAL.PRODUCTION_LINE, quantity: st.qty, reference: st.mo, reason: '§productionRequest' })
        }
        s.lots.push(sub)
        if (st.overrideOf) {
          s.alerts.push({ id: '', key: `FIFO_VIOLATION:${st.sub}`, type: 'FIFO_VIOLATION', severity: 'WARNING', productId: p.id, lotId: lot.id, createdAt: fin(ts, now), status: 'OPEN', resolvedAt: null, resolvedBy: null, resolution: null, note: null, conditionCleared: false, data: { picked: lot.id, recommended: st.overrideOf, reference: st.mo } })
        }
      } else if (st.kind === 'dispatch') {
        const ts = stampDaysAgo(st.daysAgo, 13, 10, now)
        ev({ ...base, ts, type: 'DISPATCH', operatorId: 'SHP-01', from: loc(currentLoc), to: EXTERNAL.CUSTOMER, quantity: st.qty, previousValue: String(qtyNow), newValue: String(qtyNow - st.qty), reference: st.so, reason: '§customerOrder' })
        qtyNow -= st.qty
        if (st.full) { lot.shelfId = null; lot.position = null }
      }
    }
    // Expiry flagged by the daily rule check on the day after expiry.
    if (expiry && expiry < today) {
      lot.qcStatus = 'EXPIRED'
      const [y, m, d] = addDays(expiry, 1).split('-').map(Number)
      ev({ ...base, ts: new Date(y, m - 1, d, 0, 5).toISOString(), type: 'EXPIRY_FLAG', operatorId: 'SYSTEM', from: loc(sl.loc), to: loc(sl.loc), quantity: lot.quantity, previousValue: 'APPROVED', newValue: 'EXPIRED', reason: '§autoExpiry', status: 'WARNING' })
    }
    s.lots.push(lot)
  }

  // Cycle counts (one discrepancy left open for investigation)
  const counts: [string, number, number, number][] = [['LOT-010', 400, 400, 6], ['LOT-022', 70, 70, 3], ['LOT-013', 1200, 1150, 2]]
  for (const [lotId, digital, physical, daysAgo] of counts) {
    const lot = s.lots.find((l) => l.id === lotId)!
    const ts = stampDaysAgo(daysAgo, 15, 30, now)
    const diff = physical - digital
    s.counts.push({ id: `CC-000${s.counts.length + 1}`, lotId, ts, operatorId: 'WH-02', digitalQty: digital, physicalQty: physical, diff, status: diff === 0 ? 'MATCH' : 'DISCREPANCY' })
    ev({ ts, type: 'CYCLE_COUNT', operatorId: 'WH-02', productId: lot.productId, lotId, from: `${lot.shelfId}-P${lot.position}`, to: `${lot.shelfId}-P${lot.position}`, quantity: physical, previousValue: String(digital), newValue: String(physical), reason: '§cycleCount', status: diff === 0 ? 'COMPLETED' : 'WARNING' })
    if (diff !== 0) {
      s.alerts.push({ id: '', key: `STOCK_DISCREPANCY:CC-000${s.counts.length}`, type: 'STOCK_DISCREPANCY', severity: 'CRITICAL', productId: lot.productId, lotId, createdAt: ts, status: 'OPEN', resolvedAt: null, resolvedBy: null, resolution: null, note: null, conditionCleared: false, data: { digital, physical, diff, countId: `CC-000${s.counts.length}` } })
    }
  }
  s.counters.count = s.counts.length

  raw.sort((a, b) => a.ts.localeCompare(b.ts))
  s.events = raw.map((e, i) => ({ ...e, id: `EV-${String(i + 1).padStart(5, '0')}` }))
  s.counters.event = s.events.length
  s.alerts.forEach((a, i) => (a.id = `AL-${String(i + 1).padStart(4, '0')}`))
  s.counters.alert = s.alerts.length

  runRules(s, now)
  // Expiry alerts carry the date the daily check flagged the lot.
  for (const a of s.alerts) {
    if (a.type !== 'EXPIRED') continue
    const flag = s.events.find((e) => e.type === 'EXPIRY_FLAG' && e.lotId === a.lotId)
    if (flag) a.createdAt = flag.ts
  }
  return s
}
