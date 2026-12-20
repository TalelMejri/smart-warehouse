/**
 * Initial dataset loaded into the database by the supervisor ("Load demo data").
 * Products follow Derbigum Africa's product families (bituminous membranes, Ceracol tile adhesives,
 * primer, mastic) and their raw materials. Quantities, lots, suppliers and history are SAMPLE values,
 * generated relative to the loading date so expiry situations stay consistent. Edit or delete them
 * from the app or the Firebase console once real data is available.
 * LOT-001 reproduces the reference record of the challenge brief (500 kg, received 2026-10-01, RM-Z01-S03).
 */
import type { AdjustCause, Alert, AppNotification, CountTrigger, CycleCount, EventType, Lot, Product, QcStatus, Settings, WarehouseEvent, WarehouseState } from '@/models/types'
import { EXTERNAL, locationLabel } from './layout'
import { addDays, addHours, stampDaysAgo, toDateISO } from '@/utils/date'
import { runRules, type EventInput } from '@/services/engine'
import { abcAnalysis, abcClassMap } from '@/rules/abc'
import { suggestStorage } from '@/rules/stock'

export const STATE_VERSION = 5

export const DEFAULT_SETTINGS: Settings = {
  expiryCriticalDays: 7,
  expiryWarningDays: 30,
  pendingQcMaxHours: 48,
  qrBaseUrl: '',
  countPerDay: 10,
  countMaxDays: 180,
}

export const INHOUSE = 'In-house production'

const PRODUCTS: Omit<Product, 'createdAt'>[] = [
  // Raw materials
  { id: 'MP-2026-001', name: 'Polymère SBS en granulés', category: 'RAW_MATERIAL', unit: 'kg', supplier: 'EuroPolymères SA', minStock: 300, shelfLifeDays: 365, unitCost: 9.5 },
  { id: 'MP-2026-002', name: 'Polymère APP (polypropylène atactique)', category: 'RAW_MATERIAL', unit: 'kg', supplier: 'Atlas Polymers', minStock: 400, shelfLifeDays: 540, unitCost: 6.8 },
  { id: 'MP-2026-003', name: 'Ciment gris CEM I 42.5 N', category: 'RAW_MATERIAL', unit: 'kg', supplier: 'Ciments du Littoral', minStock: 1000, shelfLifeDays: 90, unitCost: 0.35 },
  { id: 'MP-2026-004', name: 'Adjuvant retardateur de prise', category: 'RAW_MATERIAL', unit: 'kg', supplier: 'ChemAdd Industries', minStock: 50, shelfLifeDays: 120, unitCost: 22 },
  { id: 'MP-2026-005', name: 'Voile polyester non tissé 180 g/m²', category: 'RAW_MATERIAL', unit: 'roll', supplier: 'TexNonTissé', minStock: 30, shelfLifeDays: null, unitCost: 480 },
  { id: 'MP-2026-006', name: 'White-spirit (solvant pour primaire)', category: 'RAW_MATERIAL', unit: 'L', supplier: 'Petro Solvants', minStock: 400, shelfLifeDays: 365, unitCost: 4.2 },
  { id: 'MP-2026-007', name: 'Talc micronisé (charge minérale)', category: 'RAW_MATERIAL', unit: 'kg', supplier: 'Minéraux du Sud', minStock: 500, shelfLifeDays: null, unitCost: 0.6 },
  { id: 'MP-2026-008', name: 'Voile de verre 50 g/m²', category: 'RAW_MATERIAL', unit: 'roll', supplier: 'TexNonTissé', minStock: 20, shelfLifeDays: null, unitCost: 260 },
  // Packaging
  { id: 'EM-2026-001', name: 'Sacs kraft à valve 25 kg (imprimés Ceracol)', category: 'PACKAGING', unit: 'pcs', supplier: 'Emballages Kraft Méditerranée', minStock: 2000, shelfLifeDays: null, unitCost: 0.45 },
  { id: 'EM-2026-002', name: 'Film étirable 500 mm', category: 'PACKAGING', unit: 'roll', supplier: 'Emballages Kraft Méditerranée', minStock: 20, shelfLifeDays: null, unitCost: 38 },
  // unitCost = SAMPLE standard cost in TND per unit, to replace with the ERP values.
  // Finished products — baselinePicks = customer dispatches over the last 12 months (ERP sales history)
  { id: 'PF-2026-001', name: 'Membrane APP 4 mm armée polyester', category: 'FINISHED', unit: 'roll', supplier: INHOUSE, minStock: 50, shelfLifeDays: null, baselinePicks: 1200, unitCost: 95 },
  { id: 'PF-2026-002', name: 'Membrane SBS 3 mm armée polyester', category: 'FINISHED', unit: 'roll', supplier: INHOUSE, minStock: 40, shelfLifeDays: null, baselinePicks: 900, unitCost: 120 },
  { id: 'PF-2026-003', name: 'Ceracol C1 — mortier-colle gris 25 kg', category: 'FINISHED', unit: 'bag', supplier: INHOUSE, minStock: 150, shelfLifeDays: 365, baselinePicks: 600, unitCost: 14 },
  { id: 'PF-2026-004', name: "Primaire d'imprégnation bitumineux 20 L", category: 'FINISHED', unit: 'drum', supplier: INHOUSE, minStock: 30, shelfLifeDays: 730, baselinePicks: 350, unitCost: 165 },
  { id: 'PF-2026-005', name: 'Ceracol C2 — mortier-colle blanc 25 kg', category: 'FINISHED', unit: 'bag', supplier: INHOUSE, minStock: 100, shelfLifeDays: 365, baselinePicks: 300, unitCost: 22 },
  { id: 'PF-2026-006', name: 'Membrane APP 4 mm autoprotégée ardoisée', category: 'FINISHED', unit: 'roll', supplier: INHOUSE, minStock: 30, shelfLifeDays: null, baselinePicks: 220, unitCost: 135 },
  { id: 'PF-2026-007', name: 'Mastic bitumineux 5 kg', category: 'FINISHED', unit: 'pcs', supplier: INHOUSE, minStock: 40, shelfLifeDays: 365, baselinePicks: 170, unitCost: 38 },
  { id: 'PF-2026-008', name: 'Membrane SBS 4 mm anti-racines', category: 'FINISHED', unit: 'roll', supplier: INHOUSE, minStock: 10, shelfLifeDays: null, baselinePicks: 100, unitCost: 175 },
  { id: 'PF-2026-009', name: 'Bande de pontage autocollante 10 m', category: 'FINISHED', unit: 'roll', supplier: INHOUSE, minStock: 20, shelfLifeDays: 540, baselinePicks: 70, unitCost: 45 },
  { id: 'PF-2026-010', name: 'Ceracol Joint — mortier de jointoiement 5 kg', category: 'FINISHED', unit: 'bag', supplier: INHOUSE, minStock: 50, shelfLifeDays: 365, baselinePicks: 30, unitCost: 9 },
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
  /** Lots received today: hours ago. */
  hoursAgo?: number
  /** Expiry: days from today, absolute date, null = none, undefined = shelf life from receipt. */
  exp?: number | string | null
  loc: [string, number] | null
  qc: QcStatus
  /** QCQ = still in QC quarantine (pending, or decided and waiting to be put away). */
  stage: 'QCQ' | 'STORED'
  steps?: Step[]
  note?: string
  ref?: string
  putawayReason?: string
}

const LOTS: SeedLot[] = [
  // ---- Raw materials & packaging (RM) — LOT-001 is the reference record from the brief.
  { id: 'LOT-001', product: 'MP-2026-001', qty: 500, rd: '2026-10-01', hour: 8, exp: '2027-10-01', loc: ['RM-Z01-S03', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0912',
    steps: [
      { kind: 'transfer', from: ['RM-Z01-S01', 2], daysAgo: 18, reason: '§reorganization' },
      { kind: 'pick', sub: 'LOT-001.1', qty: 120, mo: 'OF-2026-0398', daysAgo: 9 },
    ] },
  { id: 'LOT-002', product: 'MP-2026-001', qty: 320, rd: 62, exp: 303, loc: ['RM-Z01-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0731',
    steps: [{ kind: 'pick', sub: 'LOT-002.1', qty: 80, mo: 'OF-2026-0412', daysAgo: 0, staged: ['PCK-Z01-S01', 1] }] },
  { id: 'LOT-003', product: 'MP-2026-001', qty: 260, rd: 8, exp: 357, loc: ['RM-Z01-S04', 2], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-1008' },
  { id: 'LOT-004', product: 'MP-2026-002', qty: 800, rd: 40, exp: 500, loc: ['RM-Z02-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0820' },
  { id: 'LOT-005', product: 'MP-2026-002', qty: 650, rd: 12, exp: 528, loc: ['RM-Z02-S01', 2], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0987',
    steps: [{ kind: 'pick', sub: 'LOT-005.1', qty: 50, mo: 'OF-2026-0405', daysAgo: 5, overrideOf: 'LOT-004' }] },
  { id: 'LOT-006', product: 'MP-2026-003', qty: 1200, rd: 85, exp: 5, loc: ['RM-Z02-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0455' },
  { id: 'LOT-007', product: 'MP-2026-003', qty: 1500, rd: 30, exp: 60, loc: ['RM-Z02-S02', 2], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0899' },
  { id: 'LOT-008', product: 'MP-2026-004', qty: 35, rd: 125, exp: -4, loc: ['RM-Z02-S03', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0530' },
  { id: 'LOT-009', product: 'MP-2026-004', qty: 25, rd: 20, exp: 100, loc: ['RM-Z02-S03', 2], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0950' },
  { id: 'LOT-010', product: 'MP-2026-005', qty: 40, rd: 45, exp: null, loc: ['RM-Z03-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0802' },
  { id: 'LOT-011', product: 'MP-2026-006', qty: 600, rd: 70, exp: 20, loc: ['RM-Z03-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0688' },
  { id: 'LOT-012', product: 'MP-2026-007', qty: 2000, rd: 33, exp: null, loc: ['RM-Z03-S03', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0874' },
  { id: 'LOT-013', product: 'EM-2026-001', qty: 5000, rd: 25, exp: null, loc: ['RM-Z03-S04', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0921' },
  { id: 'LOT-014', product: 'EM-2026-002', qty: 12, rd: 50, exp: null, loc: null, qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0766', note: '§outdoorNote' },
  { id: 'LOT-015', product: 'MP-2026-008', qty: 60, rd: 18, exp: null, loc: ['RM-Z01-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0955' },
  { id: 'LOT-016', product: 'MP-2026-007', qty: 1800, rd: 10, exp: null, loc: ['RM-Z03-S03', 2], qc: 'APPROVED', stage: 'STORED', ref: 'BL-26-0993' },
  // ---- Finished goods, stored by ABC class (zone A = next to the dispatch door)
  { id: 'LOT-017', product: 'PF-2026-005', qty: 56, rd: 24, loc: ['FGB-Z01-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0386' },
  { id: 'LOT-018', product: 'PF-2026-006', qty: 30, rd: 3, exp: null, loc: ['FGB-Z01-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0409' },
  { id: 'LOT-019', product: 'PF-2026-005', qty: 56, rd: 1, hour: 16, loc: ['QCQ-Z01-S02', 1], qc: 'PENDING_QC', stage: 'QCQ', ref: 'OF-2026-0410' },
  { id: 'LOT-020', product: 'PF-2026-001', qty: 90, rd: 14, exp: null, loc: ['FGA-Z01-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0395',
    steps: [{ kind: 'dispatch', qty: 30, so: 'CV-2026-0187', daysAgo: 6 }] },
  { id: 'LOT-021', product: 'PF-2026-001', qty: 60, rd: 2, hour: 14, exp: null, loc: ['QCQ-Z01-S01', 1], qc: 'PENDING_QC', stage: 'QCQ', ref: 'OF-2026-0407' },
  { id: 'LOT-022', product: 'PF-2026-002', qty: 70, rd: 21, exp: null, loc: ['FGA-Z01-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0388' },
  { id: 'LOT-023', product: 'PF-2026-002', qty: 40, rd: 6, exp: null, loc: ['FGA-Z01-S03', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0403' },
  { id: 'LOT-024', product: 'PF-2026-007', qty: 48, rd: 377, exp: -12, loc: ['FGB-Z01-S03', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2025-0302' },
  { id: 'LOT-025', product: 'PF-2026-003', qty: 112, rd: 15, exp: 350, loc: ['FGA-Z01-S04', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0394' },
  { id: 'LOT-026', product: 'PF-2026-004', qty: 48, rd: 35, loc: ['FGA-Z01-S01', 2], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0377',
    steps: [{ kind: 'dispatch', qty: 20, so: 'CV-2026-0179', daysAgo: 11 }] },
  { id: 'LOT-027', product: 'PF-2026-004', qty: 24, rd: 9, loc: ['FGA-Z01-S02', 2], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0401' },
  // ---- Rejected
  { id: 'LOT-028', product: 'MP-2026-006', qty: 200, rd: 5, exp: 85, loc: ['RET-Z01-S01', 1], qc: 'REJECTED', stage: 'STORED', ref: 'BL-26-1011' },
  { id: 'LOT-029', product: 'MP-2026-002', qty: 500, rd: 4, exp: 536, loc: ['QCQ-Z02-S01', 1], qc: 'REJECTED', stage: 'QCQ', ref: 'BL-26-1015' },
  // ---- Arrived today, waiting for QC
  { id: 'LOT-030', product: 'MP-2026-001', qty: 400, rd: 0, hoursAgo: 1.5, exp: 365, loc: ['QCQ-Z01-S03', 1], qc: 'PENDING_QC', stage: 'QCQ', ref: 'BL-26-1031' },
  { id: 'LOT-031', product: 'EM-2026-001', qty: 3000, rd: 0, hoursAgo: 2.5, exp: null, loc: ['QCQ-Z01-S03', 2], qc: 'PENDING_QC', stage: 'QCQ', ref: 'BL-26-1032' },
  // ---- Fully dispatched (history only)
  { id: 'LOT-032', product: 'PF-2026-001', qty: 0, rd: 40, exp: null, loc: ['FGA-Z01-S03', 2], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0362',
    steps: [{ kind: 'dispatch', qty: 100, so: 'CV-2026-0171', daysAgo: 27, full: true }] },
  // ---- A-class product stored in zone C while zone A was full → relocation suggestion
  { id: 'LOT-033', product: 'PF-2026-002', qty: 30, rd: 28, exp: null, loc: ['FGC-Z02-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0383', putawayReason: '§abcOverflow' },
  { id: 'LOT-034', product: 'PF-2026-008', qty: 20, rd: 60, exp: null, loc: ['FGC-Z01-S01', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0351' },
  { id: 'LOT-035', product: 'PF-2026-009', qty: 40, rd: 75, loc: ['FGC-Z01-S02', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0340' },
  { id: 'LOT-036', product: 'PF-2026-010', qty: 120, rd: 50, loc: ['FGC-Z01-S03', 1], qc: 'APPROVED', stage: 'STORED', ref: 'OF-2026-0358' },
  // ---- Approved this morning, still in quarantine: storekeepers have been notified to put it away
  { id: 'LOT-037', product: 'PF-2026-003', qty: 112, rd: 1, hour: 15, loc: ['QCQ-Z02-S02', 1], qc: 'APPROVED', stage: 'QCQ', ref: 'OF-2026-0411' },
]

/** Cycle counts of the sample history (lots without later movements, so the counted quantity is the current one). */
interface SeedCount {
  lot: string
  /** Days ago. */
  d: number
  op: string
  trigger: CountTrigger
  /** Physical quantity found when it differs from the system (open discrepancy, or counting error when `cleared`). */
  found?: number
  cleared?: boolean
  /** Confirmed loss adjusted by the supervisor. */
  loss?: number
  cause?: AdjustCause
  note?: string
}

const COUNTS: SeedCount[] = [
  { lot: 'LOT-034', d: 45, op: 'WH-02', trigger: 'MANUAL' },
  { lot: 'LOT-011', d: 40, op: 'WH-01', trigger: 'RISK' },
  { lot: 'LOT-035', d: 38, op: 'WH-02', trigger: 'RISK' },
  { lot: 'LOT-036', d: 30, op: 'WH-02', trigger: 'RISK', found: 118, cleared: true },
  { lot: 'LOT-004', d: 25, op: 'WH-01', trigger: 'RANDOM' },
  { lot: 'LOT-012', d: 20, op: 'WH-02', trigger: 'RISK' },
  { lot: 'LOT-017', d: 16, op: 'WH-01', trigger: 'RISK' },
  { lot: 'LOT-009', d: 14, op: 'WH-02', trigger: 'RISK', loss: 3, cause: 'MISSED_SCAN', note: 'Used for a production trial without a picking record' },
  { lot: 'LOT-025', d: 13, op: 'WH-01', trigger: 'RISK' },
  { lot: 'LOT-007', d: 12, op: 'WH-01', trigger: 'RISK', loss: 25, cause: 'DAMAGE', note: 'Torn bag found behind the pallet' },
  { lot: 'LOT-015', d: 8, op: 'WH-02', trigger: 'RISK', loss: 2, cause: 'MISSED_SCAN', note: '2 rolls sent to the line without a scan' },
  { lot: 'LOT-027', d: 6, op: 'WH-01', trigger: 'RANDOM' },
  { lot: 'LOT-010', d: 6, op: 'WH-02', trigger: 'RISK' },
  { lot: 'LOT-022', d: 3, op: 'WH-02', trigger: 'RISK' },
  { lot: 'LOT-013', d: 2, op: 'WH-02', trigger: 'RISK', found: 4850 },
]

const fin = (iso: string, now: Date) => (new Date(iso).getTime() > now.getTime() - 15 * 60_000 ? new Date(now.getTime() - 25 * 60_000).toISOString() : iso)

export function buildDemoState(now = new Date()): WarehouseState {
  const today = toDateISO(now)
  const s: WarehouseState = {
    version: STATE_VERSION,
    seededAt: now.toISOString(),
    products: PRODUCTS.map((p) => ({ ...p, createdAt: stampDaysAgo(400, 9, 0, now) })),
    lots: [],
    events: [],
    alerts: [],
    counts: [],
    notifications: [],
    settings: { ...DEFAULT_SETTINGS },
    locateTimesMs: [],
    counters: { event: 0, lot: 37, alert: 0, count: 0, notification: 0 },
    kpiStart: null,
    rev: 0,
  }
  const raw: Omit<WarehouseEvent, 'id'>[] = []
  const ev = (e: EventInput & { ts: string }) =>
    raw.push({
      ts: fin(e.ts, now), type: e.type as EventType, operatorId: e.operatorId, productId: e.productId ?? null, lotId: e.lotId ?? null,
      from: e.from ?? null, to: e.to ?? null, quantity: e.quantity ?? null, previousValue: e.previousValue ?? null,
      newValue: e.newValue ?? null, reason: e.reason ?? null, reference: e.reference ?? null, status: e.status ?? 'COMPLETED',
    })
  const loc = (l: [string, number] | null) => (l ? `${l[0]}-P${l[1]}` : null)
  const productOf = (id: string) => s.products.find((p) => p.id === id)!
  let n = 0
  const receiptTs: Record<string, string> = {}

  for (const sl of LOTS) {
    const p = productOf(sl.product)
    const inHouse = p.supplier === INHOUSE
    n++
    let t0: string
    if (typeof sl.rd === 'string') {
      const [y, m, d] = sl.rd.split('-').map(Number)
      t0 = new Date(y, m - 1, d, sl.hour ?? 8, 30).toISOString()
    } else if (sl.rd === 0) {
      t0 = new Date(now.getTime() - (sl.hoursAgo ?? 1.5) * 3_600_000).toISOString()
    } else {
      t0 = stampDaysAgo(sl.rd, sl.hour ?? 8, 15 + (sl.id.charCodeAt(6) % 40), now)
    }
    receiptTs[sl.id] = t0
    const recvDate = toDateISO(new Date(t0))
    const expiry =
      sl.exp === null ? null : typeof sl.exp === 'string' ? sl.exp : typeof sl.exp === 'number' ? addDays(today, sl.exp) : p.shelfLifeDays ? addDays(recvDate, p.shelfLifeDays) : null
    const steps = sl.steps ?? []
    const consumed = steps.reduce((sum, st) => sum + (st.kind === 'pick' || st.kind === 'dispatch' ? st.qty : 0), 0)
    const initial = sl.qty + consumed
    const qcBy = n % 2 ? 'QC-01' : 'QC-02'
    const receiver = n % 3 ? 'WH-01' : 'WH-02'
    const qcqShelf: [string, number] = sl.stage === 'QCQ' && sl.loc ? sl.loc : [`QCQ-Z02-S0${(n % 3) + 1}`, 2]
    const firstStorage = (steps.find((x) => x.kind === 'transfer') as Extract<Step, { kind: 'transfer' }> | undefined)?.from ?? sl.loc

    const lot: Lot = {
      id: sl.id, lotNumber: sl.id, productId: p.id, supplier: p.supplier, receivedAt: t0,
      manufacturedAt: inHouse ? recvDate : addDays(recvDate, -20 - (n % 15)),
      expiryDate: expiry, quantity: sl.qty, initialQuantity: initial,
      shelfId: sl.loc?.[0] ?? null, position: sl.loc?.[1] ?? null, qcStatus: sl.qc,
      stockStatus: sl.qty === 0 ? 'DISPATCHED' : 'IN_STOCK', parentLotId: null,
      qcBy: null, qcAt: null, reference: sl.ref ?? null, note: sl.note ?? null,
    }
    const base = { productId: p.id, lotId: lot.id }

    // Receipt — every arrival goes straight into QC quarantine.
    ev({ ...base, ts: t0, type: 'RECEIPT', operatorId: inHouse ? 'PRD-01' : receiver,
      from: inHouse ? EXTERNAL.PRODUCTION_LINE : EXTERNAL.SUPPLIER, to: loc(qcqShelf), quantity: initial,
      newValue: 'PENDING_QC', reference: sl.ref ?? null, reason: inHouse ? '§inHouseOutput' : '§toQuarantine' })
    if (sl.qc === 'PENDING_QC') { s.lots.push(lot); continue }

    // QC decision
    const qcTs = addHours(t0, inHouse ? 3 : 5)
    const decision = sl.qc === 'REJECTED' ? 'REJECTED' : 'APPROVED'
    ev({ ...base, ts: qcTs, type: 'QC_DECISION', operatorId: qcBy, from: loc(qcqShelf), to: loc(qcqShelf), quantity: initial, previousValue: 'PENDING_QC', newValue: decision, reason: decision === 'APPROVED' ? '§qcConform' : '§qcNonConform' })
    lot.qcBy = qcBy
    lot.qcAt = fin(qcTs, now)
    if (sl.stage === 'QCQ') { s.lots.push(lot); continue }

    // Put-away by a storekeeper
    const putTo = decision === 'REJECTED' ? sl.loc : firstStorage
    ev({ ...base, ts: addHours(t0, inHouse ? 5 : 7), type: 'PUTAWAY', operatorId: 'WH-01', from: loc(qcqShelf), to: putTo ? loc(putTo) : null, quantity: initial,
      reason: putTo ? (decision === 'REJECTED' ? '§toReturns' : sl.putawayReason ?? '§putaway') : '§outdoorNote', status: putTo ? 'COMPLETED' : 'WARNING' })

    let qtyNow = initial
    let currentLoc = putTo
    for (const st of steps) {
      if (st.kind === 'transfer') {
        ev({ ...base, ts: stampDaysAgo(st.daysAgo, 10, 20, now), type: 'TRANSFER', operatorId: 'WH-02', from: loc(st.from), to: loc(sl.loc), quantity: qtyNow, reason: st.reason })
        currentLoc = sl.loc
      } else if (st.kind === 'pick') {
        const ts = st.daysAgo === 0 ? new Date(now.getTime() - 50 * 60_000).toISOString() : stampDaysAgo(st.daysAgo, 7, 40, now)
        if (st.overrideOf) {
          ev({ ...base, ts, type: 'FIFO_OVERRIDE', operatorId: 'PRD-01', from: loc(currentLoc), to: null, quantity: st.qty, previousValue: st.overrideOf, newValue: lot.id, reason: '§fifoBlockedAccess', reference: st.mo, status: 'WARNING' })
        }
        const stagedAt = st.staged ?? ['PCK-Z01-S04', 2]
        ev({ ...base, lotId: st.sub, ts, type: 'PRODUCTION_PICK', operatorId: 'PRD-01', from: loc(currentLoc), to: loc(stagedAt as [string, number]), quantity: st.qty, previousValue: String(qtyNow), newValue: String(qtyNow - st.qty), reference: st.mo, reason: '§productionRequest' })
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

  // Cycle-count history of the last weeks (risk-based plan): matches, a counting error cleared by a recount,
  // discrepancies confirmed by a second operator and adjusted by the supervisor with a root cause, and one open
  // discrepancy waiting for its recount by another operator.
  const alertOf = (lot: Lot, countId: string, ts: string, digital: number, physical: number): Alert => ({
    id: '', key: `STOCK_DISCREPANCY:${countId}`, type: 'STOCK_DISCREPANCY', severity: Math.abs(physical - digital) / digital > 0.02 ? 'CRITICAL' : 'WARNING',
    productId: lot.productId, lotId: lot.id, createdAt: ts, status: 'OPEN', resolvedAt: null, resolvedBy: null, resolution: null, note: null,
    conditionCleared: false, data: { digital, physical, diff: physical - digital, countId },
  })
  for (const sc of COUNTS) {
    const lot = s.lots.find((l) => l.id === sc.lot)!
    const where = locationLabel(lot.shelfId, lot.position)
    const ts = stampDaysAgo(sc.d, 9 + (s.counts.length % 6), 10 + ((s.counts.length * 13) % 45), now)
    const count = (at: string, op: string, physical: number, trigger: CountTrigger, status: CycleCount['status']) => {
      const id = `CC-${String(s.counts.length + 1).padStart(4, '0')}`
      const digital = lot.quantity
      s.counts.push({ id, lotId: lot.id, ts: at, operatorId: op, digitalQty: digital, physicalQty: physical, diff: physical - digital, status, location: where, trigger })
      ev({ ts: at, type: 'CYCLE_COUNT', operatorId: op, productId: lot.productId, lotId: lot.id, from: where, to: where, quantity: physical, previousValue: String(digital), newValue: String(physical), reason: '§cycleCount', reference: trigger, status: physical === digital ? 'COMPLETED' : 'WARNING' })
      return s.counts[s.counts.length - 1]
    }
    if (sc.found === undefined && sc.loss === undefined) {
      count(ts, sc.op, lot.quantity, sc.trigger, 'MATCH')
      continue
    }
    const recountBy = sc.op === 'WH-01' ? 'WH-02' : 'WH-01'
    if (sc.loss === undefined) {
      const first = count(ts, sc.op, sc.found!, sc.trigger, 'DISCREPANCY')
      const alert = alertOf(lot, first.id, ts, lot.quantity, sc.found!)
      s.alerts.push(alert)
      if (sc.cleared) {
        const rts = addHours(ts, 2)
        first.status = 'CLEARED'
        count(rts, recountBy, lot.quantity, 'RECOUNT', 'MATCH')
        Object.assign(alert, { status: 'RESOLVED', resolution: 'AUTO', resolvedAt: rts, resolvedBy: recountBy, note: '§recountCleared', conditionCleared: true })
      }
      continue
    }
    // Confirmed by a recount, then adjusted by the supervisor.
    const physical = lot.quantity - sc.loss
    const first = count(ts, sc.op, physical, sc.trigger, 'ADJUSTED')
    const second = count(addHours(ts, 2), recountBy, physical, 'RECOUNT', 'ADJUSTED')
    first.cause = second.cause = sc.cause
    const ats = addHours(ts, 4)
    const reason = `§cause.${sc.cause} | ${sc.note}`
    ev({ ts: ats, type: 'ADJUSTMENT', operatorId: 'SUP-01', productId: lot.productId, lotId: lot.id, from: where, to: where, quantity: -sc.loss, previousValue: String(lot.quantity), newValue: String(physical), reason, reference: `${first.id},${second.id}` })
    s.alerts.push({ ...alertOf(lot, first.id, ts, lot.quantity, physical), status: 'RESOLVED', resolution: 'MANUAL', resolvedAt: ats, resolvedBy: 'SUP-01', note: reason, conditionCleared: true })
    lot.quantity = physical
  }
  s.counters.count = s.counts.length

  raw.sort((a, b) => a.ts.localeCompare(b.ts))
  s.events = raw.map((e, i) => ({ ...e, id: `EV-${String(i + 1).padStart(5, '0')}` }))
  s.counters.event = s.events.length
  s.alerts.forEach((a, i) => (a.id = `AL-${String(i + 1).padStart(4, '0')}`))
  s.counters.alert = s.alerts.length

  // Open task notifications matching the current state.
  const abc = abcClassMap(abcAnalysis(s.products, s.events, today))
  const notify = (n: Omit<AppNotification, 'id' | 'status' | 'doneAt' | 'doneBy' | 'readBy'>) =>
    s.notifications.push({ ...n, id: `NT-${String(s.notifications.length + 1).padStart(4, '0')}`, status: 'OPEN', doneAt: null, doneBy: null, readBy: [] })
  for (const l of s.lots) {
    if (l.shelfId?.startsWith('QCQ') !== true) continue
    const p = productOf(l.productId)
    const here = locationLabel(l.shelfId, l.position)!
    if (l.qcStatus === 'PENDING_QC') {
      notify({ ts: receiptTs[l.id], type: 'QC_REQUIRED', role: 'QC_INSPECTOR', lotId: l.id, productId: p.id, params: { location: here }, createdBy: p.supplier === INHOUSE ? 'PRD-01' : 'WH-01' })
    } else {
      const target = suggestStorage(l, p, abc[p.id] ?? 'B', s.lots, today)
      notify({
        ts: l.qcAt!, type: l.qcStatus === 'APPROVED' ? 'PUTAWAY' : 'RETURN', role: 'STOREKEEPER', lotId: l.id, productId: p.id,
        params: { location: target ? `${target.shelf}-P${target.position}` : '—', zone: target?.zone ?? '' }, createdBy: l.qcBy ?? 'QC-01',
      })
    }
  }
  const ready = s.lots.find((l) => l.id === 'LOT-018')!
  notify({ ts: s.events.find((e) => e.type === 'PUTAWAY' && e.lotId === ready.id)!.ts, type: 'READY_TO_SHIP', role: 'SHIPPING', lotId: ready.id, productId: ready.productId, params: { location: locationLabel(ready.shelfId, ready.position)! }, createdBy: 'WH-01' })
  s.notifications.sort((a, b) => a.ts.localeCompare(b.ts))
  s.notifications.forEach((x, i) => (x.id = `NT-${String(i + 1).padStart(4, '0')}`))
  s.counters.notification = s.notifications.length

  runRules(s, now)
  // Expiry alerts carry the date the daily check flagged the lot.
  for (const a of s.alerts) {
    if (a.type !== 'EXPIRED') continue
    const flag = s.events.find((e) => e.type === 'EXPIRY_FLAG' && e.lotId === a.lotId)
    if (flag) a.createdAt = flag.ts
  }
  return s
}

/** Empty state shown before the database is loaded. */
export function emptyState(): WarehouseState {
  return {
    version: STATE_VERSION, seededAt: '', products: [], lots: [], events: [], alerts: [], counts: [], notifications: [],
    settings: { ...DEFAULT_SETTINGS }, locateTimesMs: [], counters: { event: 0, lot: 0, alert: 0, count: 0, notification: 0 }, kpiStart: null, rev: 0,
  }
}
