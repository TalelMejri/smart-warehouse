/**
 * Centralized warehouse state. Every page reads from this store and every operation
 * goes through one of its actions, which:
 *   1. checks the operator's role and validates the input against the business rules (src/rules),
 *   2. mutates the state,
 *   3. records an audit event and the task notifications for the next role,
 *   4. re-runs the rule engine (expiry flags + alerts).
 *
 * Implementation: a Zustand vanilla store holds an immutable snapshot. An action works on a
 * deep-cloned draft (nested actions share it) that is published as the next snapshot when the
 * outermost action returns. The published change is then handed to the commit handler — the
 * Firestore sync layer (src/services/sync.ts) — which writes it to the shared database.
 */
import { useMemo } from 'react'
import { createStore, useStore } from 'zustand'
import type {
  AbcClass, AdjustCause, Alert, AlertType, AppNotification, Category, ExitType, Lot, NotificationType, OpResult, Product, QcStatus, Settings, Severity, Unit,
  WarehouseEvent, WarehouseState, ZoneCode,
} from '@/models/types'
import { buildDemoState, emptyState } from '@/data/seed'
import { DEMO_OPERATORS, EXTERNAL, SHELF_MAP, SHELVES, ZONE_ORDER, isFinishedZone, locationLabel, zoneOfShelf } from '@/data/layout'
import { blockReasons, fifoCheck, fifoPlan, isOnHand, placementIssues, suggestLocation, suggestStorage, type ExitMode } from '@/rules/stock'
import { availableQuantity } from '@/rules/alerts'
import { computeKpis } from '@/rules/kpi'
import { abcAnalysis, abcClassMap } from '@/rules/abc'
import { COUNT_LIMITS, dailyCountPlan, openDiscrepancies, triggerFor } from '@/rules/countPlan'
import { can, moveAction, roleOfCode, type Action } from '@/auth/roles'
import { nextAlertId, nextCountId, nextLotId, nextNotificationId, pushEvent, runRules, lotLocation, type EventInput } from '@/services/engine'
import { addDays, nowISO, todayISO } from '@/utils/date'

/** Root causes a supervisor chooses from when adjusting a confirmed discrepancy. */
export const ADJUST_CAUSES: AdjustCause[] = ['MISSED_SCAN', 'WRONG_LOCATION', 'DAMAGE', 'EXPIRED_DISPOSED', 'UNRECORDED_RETURN', 'OTHER']

const CATEGORY_PREFIX: Record<Category, string> = { RAW_MATERIAL: 'MP', PACKAGING: 'EM', FINISHED: 'PF' }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fail = (code: string, params?: OpResult['params'], extra: Partial<OpResult> = {}): OpResult<any> => ({ ok: false, code, params, ...extra })
const done = <T>(code: string, params?: OpResult['params'], data?: T): OpResult<T> => ({ ok: true, code, params, data })

/** Where the snapshot comes from: local preview (signed out), the shared database, or memory only (tests). */
export type DataSource = 'preview' | 'remote' | 'memory'

interface Snapshot {
  state: WarehouseState
  today: string
  source: DataSource
}

/** Receives every published change of a remote snapshot. `reset` = full replacement (demo data load). */
export type CommitHandler = (prev: WarehouseState, next: WarehouseState, kind: 'action' | 'reset') => void

export function initialDemoState(): WarehouseState {
  const s = buildDemoState()
  s.kpiStart = computeKpis(s.lots, s.events, s.alerts, s.counts, s.locateTimesMs, todayISO())
  return s
}

export function createWarehouse(opts: { source?: DataSource; state?: WarehouseState } = {}) {
  const source = opts.source ?? 'memory'
  const start = opts.state ?? (source === 'memory' ? initialDemoState() : emptyState())
  runRules(start)
  const store = createStore<Snapshot>(() => ({ state: start, today: todayISO(), source }))
  let commitHandler: CommitHandler | null = null

  /* ------------------------------------------------------ draft / commit */
  let draft: WarehouseState | null = null
  const S = () => draft ?? store.getState().state
  const today = () => store.getState().today

  function publish(prev: WarehouseState, next: WarehouseState, kind: 'action' | 'reset') {
    store.setState({ state: next })
    if (store.getState().source === 'remote' && commitHandler) commitHandler(prev, next, kind)
  }

  /** Runs `fn` against a mutable draft; the outermost call publishes it as the next snapshot. */
  function tx<R>(fn: () => R): R {
    if (draft) return fn()
    const prev = store.getState().state
    draft = structuredClone(prev)
    try {
      const r = fn()
      const next = draft
      draft = null
      publish(prev, next, 'action')
      return r
    } finally {
      draft = null
    }
  }
  /** Wraps an action so every call runs inside a transaction. */
  const action = <A extends unknown[], R>(fn: (...args: A) => R) => (...args: A): R => tx(() => fn(...args))

  /** Memoizes a derived value per published snapshot (recomputed live inside a draft). */
  function derived<T>(fn: (s: WarehouseState, today: string) => T) {
    let cs: WarehouseState | null = null
    let ct = ''
    let cv: T
    return (): T => {
      if (draft) return fn(draft, today())
      const { state, today: td } = store.getState()
      if (state !== cs || td !== ct) {
        cv = fn(state, td)
        cs = state
        ct = td
      }
      return cv
    }
  }

  /** Daily rule check: re-evaluate when the calendar day changes while the app is open. */
  function tick() {
    const { state, today: td } = store.getState()
    const next = structuredClone(state)
    runRules(next)
    const changed = JSON.stringify(next) !== JSON.stringify(state)
    const t = todayISO()
    if (t !== td) store.setState({ today: t })
    if (changed) publish(state, next, 'action')
  }
  if (typeof window !== 'undefined' && source !== 'memory') window.setInterval(tick, 60_000)

  /* --------------------------------------------------------------- getters */
  const productMap = derived((s) => Object.fromEntries(s.products.map((p) => [p.id, p])) as Record<string, Product>)
  const lotMap = derived((s) => Object.fromEntries(s.lots.map((l) => [l.id, l])) as Record<string, Lot>)
  const onHand = derived((s) => s.lots.filter(isOnHand))
  const openAlerts = derived((s) => s.alerts.filter((a) => a.status === 'OPEN'))
  const abcRows = derived((s, td) => abcAnalysis(s.products, s.events, td))
  const abcMap = derived(() => abcClassMap(abcRows()))

  const occupancy = derived(() => {
    const byShelf: Record<string, Lot[]> = {}
    for (const l of onHand()) if (l.shelfId) (byShelf[l.shelfId] ??= []).push(l)
    const zones = ZONE_ORDER.map((code) => {
      const shelves = SHELVES.filter((s) => s.zone === code)
      const total = shelves.reduce((s, sh) => s + sh.positions, 0)
      const used = shelves.reduce((s, sh) => s + (byShelf[sh.id]?.length ?? 0), 0)
      return { code, total, used, pct: total ? (used / total) * 100 : 0 }
    })
    const total = zones.reduce((s, z) => s + z.total, 0)
    const used = zones.reduce((s, z) => s + z.used, 0)
    return { byShelf, zones, total, used, pct: (used / total) * 100 }
  })

  const kpis = derived((s, td) => computeKpis(s.lots, s.events, s.alerts, s.counts, s.locateTimesMs, td))
  /** Today's risk-based count plan (same for every user: it only depends on the shared data and the date). */
  const countPlan = derived((s, td) => dailyCountPlan({ lots: s.lots, products: s.products, events: s.events, counts: s.counts, settings: s.settings, today: td }))

  // Inside a draft, look records up directly (maps of the published snapshot would be stale).
  const product = (id: string | null | undefined) => (!id ? undefined : draft ? draft.products.find((p) => p.id === id) : productMap()[id])
  const lot = (id: string | null | undefined) => (!id ? undefined : draft ? draft.lots.find((l) => l.id === id) : lotMap()[id])
  const lotsOfProduct = (productId: string) => S().lots.filter((l) => l.productId === productId)
  const lotsAt = (shelf: string) => onHand().filter((l) => l.shelfId === shelf)
  const available = (productId: string) => availableQuantity(productId, S().lots, today())
  const childLots = (lotId: string) => S().lots.filter((l) => l.parentLotId === lotId)
  const abcClass = (productId: string | null | undefined): AbcClass => (productId ? (abcMap()[productId] ?? 'B') : 'B')

  /** Best storage location for a lot (hard rules, then ABC slotting for finished goods). */
  const storageFor = (l: Lot) => suggestStorage(l, product(l.productId), abcClass(l.productId), S().lots, today())

  /** Events of a lot, its parent chain and its sub-lots, chronological. */
  function lotHistory(lotId: string): WarehouseEvent[] {
    const ids = new Set<string>([lotId])
    let cur = lot(lotId)
    while (cur?.parentLotId) {
      ids.add(cur.parentLotId)
      cur = lot(cur.parentLotId)
    }
    const root = [...ids].pop()!
    const collect = (id: string) => childLots(id).forEach((c) => (ids.add(c.id), collect(c.id)))
    collect(root)
    return S().events.filter((e) => e.lotId && ids.has(e.lotId)).sort((a, b) => a.ts.localeCompare(b.ts))
  }

  const plan = (productId: string, qty: number, mode: ExitMode) => fifoPlan(lotsOfProduct(productId), product(productId), qty, today(), mode)

  /* ------------------------------------------------------------- internals */
  function record(e: EventInput) {
    const l = e.lotId ? lot(e.lotId) : undefined
    const p = e.productId ? product(e.productId) : undefined
    return pushEvent(S(), { ...e, tag: e.tag ?? l?.tag ?? p?.tag })
  }
  function after() {
    runRules(S())
  }
  function raiseEventAlert(type: AlertType, severity: Severity, key: string, productId: string | null, lotId: string | null, data: Alert['data'], tag?: string) {
    const a: Alert = {
      id: nextAlertId(S()), key, type, severity, productId, lotId, createdAt: nowISO(), status: 'OPEN',
      resolvedAt: null, resolvedBy: null, resolution: null, note: null, conditionCleared: false, data, tag,
    }
    S().alerts.push(a)
    return a
  }
  const validQty = (q: unknown) => typeof q === 'number' && Number.isFinite(q) && q > 0
  function freePosition(zone: ZoneCode, l: Pick<Lot, 'id' | 'qcStatus' | 'shelfId' | 'position' | 'expiryDate'>, p?: Product) {
    return suggestLocation(l, p, zone, S().lots, today())
  }
  /** Role check: the operator code's prefix encodes the role (QC-01 → QC inspector). */
  const allowed = (operatorId: string, a: Action) => can(roleOfCode(operatorId), a)
  const denied = (a: Action) => fail('roleRequired', { action: a })

  /* -------------------------------------------------------- notifications */
  function notify(type: NotificationType, role: AppNotification['role'], l: Lot, params: Record<string, string>, by: string) {
    S().notifications.push({
      id: nextNotificationId(S()), ts: nowISO(), type, role, lotId: l.id, productId: l.productId, params,
      status: 'OPEN', doneAt: null, doneBy: null, readBy: [], createdBy: by, tag: l.tag,
    })
  }
  /** Closes the open tasks of a lot once the work is done. */
  function completeTasks(lotId: string, types: NotificationType[], by: string) {
    const ts = nowISO()
    for (const n of S().notifications)
      if (n.lotId === lotId && n.status === 'OPEN' && types.includes(n.type)) {
        n.status = 'DONE'
        n.doneAt = ts
        n.doneBy = by
      }
  }
  function notifyStorage(l: Lot, by: string) {
    const target = storageFor(l)
    const params = { location: target ? `${target.shelf}-P${target.position}` : '—', zone: target?.zone ?? '' }
    notify(l.qcStatus === 'APPROVED' ? 'PUTAWAY' : 'RETURN', 'STOREKEEPER', l, params, by)
  }

  function markNotificationRead(id: string, code: string) {
    const n = S().notifications.find((x) => x.id === id)
    if (n && !n.readBy.includes(code)) n.readBy.push(code)
  }
  function markAllNotificationsRead(ids: string[], code: string) {
    for (const n of S().notifications) if (ids.includes(n.id) && !n.readBy.includes(code)) n.readBy.push(code)
  }

  /* ------------------------------------------------------------- products */
  function registerProduct(
    input: { name: string; category: Category; unit: Unit; supplier: string; minStock: number; shelfLifeDays: number | null; unitCost?: number; tag?: string },
    operatorId: string,
  ): OpResult<Product> {
    if (!allowed(operatorId, 'registerProduct')) return denied('registerProduct')
    const name = input.name?.trim()
    if (!name || name.length < 3) return fail('invalidName')
    if (!input.supplier?.trim()) return fail('supplierRequired')
    if (!(input.minStock >= 0)) return fail('invalidQuantity')
    if (input.shelfLifeDays !== null && !(input.shelfLifeDays > 0)) return fail('invalidShelfLife')
    if (input.unitCost !== undefined && !(input.unitCost >= 0)) return fail('invalidCost')
    if (S().products.some((p) => p.name.toLowerCase() === name.toLowerCase())) return fail('duplicateProduct', { name })
    const prefix = `${CATEGORY_PREFIX[input.category]}-2026-`
    const n = S().products.filter((p) => p.id.startsWith(prefix)).map((p) => Number(p.id.slice(prefix.length)) || 0)
    const id = `${prefix}${String(Math.max(0, ...n) + 1).padStart(3, '0')}`
    const p: Product = { id, name, category: input.category, unit: input.unit, supplier: input.supplier.trim(), minStock: input.minStock, shelfLifeDays: input.shelfLifeDays, createdAt: nowISO(), tag: input.tag }
    if (input.unitCost !== undefined) p.unitCost = input.unitCost
    S().products.push(p)
    record({ type: 'PRODUCT_REGISTERED', operatorId, productId: id, newValue: name, tag: input.tag })
    after()
    return done('productRegistered', { id }, p)
  }

  /* ----------------------------------------------------------- reception */
  /** Every receipt goes into QC quarantine (QCQ) as PENDING_QC; QC inspectors are notified. */
  function receiveLot(
    input: { productId: string; quantity: number; supplier?: string; manufacturedAt?: string | null; expiryDate?: string | null; reference?: string; tag?: string },
    operatorId: string,
  ): OpResult<Lot> {
    if (!allowed(operatorId, 'receive')) return denied('receive')
    const p = product(input.productId)
    if (!p) return fail('unknownProduct')
    if (!validQty(input.quantity)) return fail('invalidQuantity')
    const mfg = input.manufacturedAt || null
    const expiry = input.expiryDate === undefined ? (p.shelfLifeDays ? addDays(today(), p.shelfLifeDays) : null) : input.expiryDate || null
    if (expiry && expiry < today()) return fail('expiredOnReceipt', { expiry })
    if (expiry && mfg && expiry < mfg) return fail('expiryBeforeMfg')
    if (mfg && mfg > today()) return fail('mfgInFuture')
    const id = nextLotId(S())
    const draftLot = { id, qcStatus: 'PENDING_QC' as QcStatus, shelfId: null, position: null, expiryDate: expiry }
    const pos = freePosition('QCQ', draftLot, p)
    if (!pos) {
      S().counters.lot -= 1
      return fail('noSpace', { zone: 'QCQ' })
    }
    const ts = nowISO()
    const l: Lot = {
      id, lotNumber: id, productId: p.id, supplier: input.supplier?.trim() || p.supplier, receivedAt: ts, manufacturedAt: mfg, expiryDate: expiry,
      quantity: input.quantity, initialQuantity: input.quantity, shelfId: pos.shelf, position: pos.position, qcStatus: 'PENDING_QC',
      stockStatus: 'IN_STOCK', parentLotId: null, qcBy: null, qcAt: null, reference: input.reference?.trim() || null, note: null, tag: input.tag,
    }
    S().lots.push(l)
    record({
      type: 'RECEIPT', operatorId, productId: p.id, lotId: id, from: p.category === 'FINISHED' ? EXTERNAL.PRODUCTION_LINE : EXTERNAL.SUPPLIER,
      to: lotLocation(l), quantity: l.quantity, newValue: 'PENDING_QC', reference: l.reference, reason: '§toQuarantine',
    })
    notify('QC_REQUIRED', 'QC_INSPECTOR', l, { location: lotLocation(l)! }, operatorId)
    after()
    return done('lotReceived', { id, location: lotLocation(l)! }, l)
  }

  /* -------------------------------------------------------------- quality */
  /** QC decision (QC inspector role). Storekeepers are then notified to put the lot away or move it to returns. */
  function qcDecision(lotId: string, decision: 'APPROVED' | 'REJECTED', operatorId: string, reason: string): OpResult {
    const l = lot(lotId)
    if (!l) return fail('unknownLot')
    if (!allowed(operatorId, 'qcDecision')) {
      record({ type: 'BLOCKED', operatorId, productId: l.productId, lotId, previousValue: l.qcStatus, newValue: decision, reason: 'QC_ROLE_REQUIRED', status: 'BLOCKED' })
      return fail('qcRoleRequired')
    }
    if (l.qcStatus !== 'PENDING_QC') return fail('notPending', { status: l.qcStatus })
    if (decision === 'APPROVED' && l.expiryDate && l.expiryDate < today()) return fail('expiredCannotApprove')
    if (decision === 'REJECTED' && !reason.trim()) return fail('reasonRequired')
    l.qcStatus = decision
    l.qcBy = operatorId
    l.qcAt = nowISO()
    record({
      type: 'QC_DECISION', operatorId, productId: l.productId, lotId, from: lotLocation(l), to: lotLocation(l), quantity: l.quantity,
      previousValue: 'PENDING_QC', newValue: decision, reason: reason.trim() || (decision === 'APPROVED' ? '§qcConform' : '§qcNonConform'),
    })
    completeTasks(lotId, ['QC_REQUIRED'], operatorId)
    if (zoneOfShelf(l.shelfId) === 'QCQ') notifyStorage(l, operatorId)
    after()
    return done(decision === 'APPROVED' ? 'qcApproved' : 'qcRejected', { id: lotId })
  }

  /* ------------------------------------------------------------ movements */
  function moveLot(lotId: string, shelf: string, position: number, operatorId: string, reason = ''): OpResult {
    const l = lot(lotId)
    if (!l) return fail('unknownLot')
    if (!isOnHand(l)) return fail('notMovable')
    const p = product(l.productId)
    if (!allowed(operatorId, moveAction(p?.category))) return denied(moveAction(p?.category))
    const issues = placementIssues(l, p, shelf, position, S().lots, today())
    if (issues.length) return fail('placementBlocked', { issues: issues.join(',') })
    const from = lotLocation(l)
    const fromZone = zoneOfShelf(l.shelfId)
    const toZone = SHELF_MAP[shelf].zone
    l.shelfId = shelf
    l.position = position
    const isPutaway = (!fromZone || fromZone === 'QCQ') && toZone !== 'QCQ' && toZone !== 'PCK'
    const toPreferred = isFinishedZone(toZone) && fromZone !== toZone && p?.category === 'FINISHED' && toZone === `FG${abcClass(p.id)}`
    record({
      type: isPutaway ? 'PUTAWAY' : 'TRANSFER', operatorId, productId: l.productId, lotId, from: from ?? '—', to: lotLocation(l), quantity: l.quantity,
      reason: reason.trim() || (isPutaway ? (toZone === 'RET' ? '§toReturns' : '§putaway') : toPreferred ? '§abcRelocation' : '§relocation'),
    })
    if (isPutaway) {
      completeTasks(lotId, ['PUTAWAY', 'RETURN'], operatorId)
      if (isFinishedZone(toZone) && l.qcStatus === 'APPROVED') notify('READY_TO_SHIP', 'SHIPPING', l, { location: lotLocation(l)! }, operatorId)
    }
    after()
    return done('moved', { id: lotId, location: lotLocation(l)! })
  }

  /** Put a lot away to its suggested location (one click from the storekeeper's task list). */
  function putAway(lotId: string, operatorId: string): OpResult {
    const l = lot(lotId)
    if (!l) return fail('unknownLot')
    if (!allowed(operatorId, 'putaway')) return denied('putaway')
    const target = storageFor(l)
    if (!target) return fail('noSpace', { zone: suggestStorage(l, product(l.productId), abcClass(l.productId), [], today())?.zone ?? '—' })
    return moveLot(lotId, target.shelf, target.position, operatorId)
  }

  /* -------------------------------------------------- production picking */
  function blockedAttempt(l: Lot, mode: 'PICK' | 'DISPATCH', operatorId: string, reasons: string[], quantity: number, reference?: string) {
    record({
      type: 'BLOCKED', operatorId, productId: l.productId, lotId: l.id, from: lotLocation(l),
      to: mode === 'DISPATCH' ? EXTERNAL.CUSTOMER : 'PCK', quantity, previousValue: l.qcStatus, newValue: mode,
      reason: reasons.join(','), reference: reference ?? null, status: 'BLOCKED',
    })
  }

  function productionPick(
    input: { productId: string; quantity: number; lotId?: string; reference?: string; overrideReason?: string },
    operatorId: string,
  ): OpResult<{ subLots: string[]; recommended?: string | null; olderLots?: string[] }> {
    if (!allowed(operatorId, 'pick')) return denied('pick')
    const p = product(input.productId)
    if (!p) return fail('unknownProduct')
    if (!validQty(input.quantity)) return fail('invalidQuantity')
    if (p.category === 'FINISHED') return fail('wrongFlow')
    const pl = plan(p.id, input.quantity, 'PICK')
    let allocations: { lot: Lot; qty: number }[]
    if (input.lotId) {
      const l = lot(input.lotId)
      if (!l || l.productId !== p.id) return fail('unknownLot')
      const reasons = blockReasons(l, p, today(), 'PICK')
      if (reasons.length) {
        blockedAttempt(l, 'PICK', operatorId, reasons, input.quantity, input.reference)
        after()
        return fail('pickBlocked', { id: l.id }, { reasons })
      }
      if (input.quantity > l.quantity) return fail('insufficientLot', { available: l.quantity, unit: p.unit })
      const fifo = fifoCheck(pl, l.id)
      if (fifo.violation) {
        if (!input.overrideReason?.trim()) {
          return { ok: false, code: 'fifoWarning', params: { id: l.id, recommended: fifo.recommendedLotId ?? '' }, data: { subLots: [], recommended: fifo.recommendedLotId, olderLots: fifo.olderLots } }
        }
        record({ type: 'FIFO_OVERRIDE', operatorId, productId: p.id, lotId: l.id, from: lotLocation(l), quantity: input.quantity, previousValue: fifo.recommendedLotId, newValue: l.id, reason: input.overrideReason.trim(), reference: input.reference ?? null, status: 'WARNING' })
        raiseEventAlert('FIFO_VIOLATION', 'WARNING', `FIFO_VIOLATION:${S().counters.event}`, p.id, l.id, { picked: l.id, recommended: fifo.recommendedLotId ?? '', reference: input.reference ?? '' }, l.tag)
      }
      allocations = [{ lot: l, qty: input.quantity }]
    } else {
      if (pl.shortfall > 0) return fail('insufficientStock', { available: pl.totalAvailable, unit: p.unit })
      allocations = pl.lines.filter((x) => x.allocate > 0).map((x) => ({ lot: x.lot, qty: x.allocate }))
    }
    // Staging positions in the production picking zone
    const subLots: string[] = []
    const taken = new Set<string>()
    const freeStaging = () => {
      for (const sh of SHELVES.filter((s) => s.zone === 'PCK'))
        for (let pos = 1; pos <= sh.positions; pos++) {
          const k = `${sh.id}#${pos}`
          if (!taken.has(k) && !S().lots.some((x) => isOnHand(x) && x.shelfId === sh.id && x.position === pos)) return { shelf: sh.id, position: pos, k }
        }
      return null
    }
    const slots = allocations.map(() => {
      const s = freeStaging()
      if (s) taken.add(s.k)
      return s
    })
    if (slots.some((s) => !s)) return fail('noStagingSpace')
    allocations.forEach(({ lot: l, qty }, i) => {
      const slot = slots[i]!
      const n = childLots(l.id).length + 1
      const subId = `${l.id}.${n}`
      const from = lotLocation(l)
      const prev = l.quantity
      l.quantity = +(l.quantity - qty).toFixed(3)
      const sub: Lot = { ...l, id: subId, quantity: qty, initialQuantity: qty, shelfId: slot.shelf, position: slot.position, stockStatus: 'STAGED', parentLotId: l.id, reference: input.reference?.trim() || null, note: null }
      if (l.quantity <= 0) {
        l.quantity = 0
        l.stockStatus = 'CONSUMED'
        l.shelfId = null
        l.position = null
      }
      S().lots.push(sub)
      record({ type: 'PRODUCTION_PICK', operatorId, productId: p.id, lotId: subId, from, to: lotLocation(sub), quantity: qty, previousValue: String(prev), newValue: String(l.quantity), reference: sub.reference, reason: input.lotId ? null : '§fifoPlan' })
      subLots.push(subId)
    })
    after()
    return done('picked', { count: subLots.length, lots: subLots.join(', ') }, { subLots })
  }

  function supplyProduction(subLotId: string, operatorId: string): OpResult {
    if (!allowed(operatorId, 'supply')) return denied('supply')
    const l = lot(subLotId)
    if (!l) return fail('unknownLot')
    if (l.stockStatus !== 'STAGED') return fail('notStaged')
    const from = lotLocation(l)
    const qty = l.quantity
    l.quantity = 0
    l.stockStatus = 'CONSUMED'
    l.shelfId = null
    l.position = null
    record({ type: 'PRODUCTION_SUPPLY', operatorId, productId: l.productId, lotId: l.id, from, to: EXTERNAL.PRODUCTION_LINE, quantity: qty, reference: l.reference })
    after()
    return done('supplied', { id: l.id })
  }

  /* ---------------------------------------------------------------- exits */
  function exitStock(
    input: { lotId: string; quantity: number; type: ExitType; reference?: string; reason?: string; overrideReason?: string },
    operatorId: string,
  ): OpResult<{ recommended?: string | null; olderLots?: string[] }> {
    const needed: Action = input.type === 'DISPATCH' ? 'dispatch' : 'returnScrap'
    if (!allowed(operatorId, needed)) return denied(needed)
    const l = lot(input.lotId)
    if (!l) return fail('unknownLot')
    const p = product(l.productId)
    if (!validQty(input.quantity)) return fail('invalidQuantity')
    if (input.type === 'DISPATCH') {
      const reasons = blockReasons(l, p, today(), 'DISPATCH')
      if (reasons.length) {
        blockedAttempt(l, 'DISPATCH', operatorId, reasons, input.quantity, input.reference)
        after()
        return fail('dispatchBlocked', { id: l.id, status: l.qcStatus }, { reasons })
      }
      const fifo = fifoCheck(plan(l.productId, input.quantity, 'DISPATCH'), l.id)
      if (fifo.violation) {
        if (!input.overrideReason?.trim()) {
          return { ok: false, code: 'fifoWarning', params: { id: l.id, recommended: fifo.recommendedLotId ?? '' }, data: { recommended: fifo.recommendedLotId, olderLots: fifo.olderLots } }
        }
        record({ type: 'FIFO_OVERRIDE', operatorId, productId: l.productId, lotId: l.id, from: lotLocation(l), quantity: input.quantity, previousValue: fifo.recommendedLotId, newValue: l.id, reason: input.overrideReason.trim(), reference: input.reference ?? null, status: 'WARNING' })
        raiseEventAlert('FIFO_VIOLATION', 'WARNING', `FIFO_VIOLATION:${S().counters.event}`, l.productId, l.id, { picked: l.id, recommended: fifo.recommendedLotId ?? '', reference: input.reference ?? '' }, l.tag)
      }
    } else if (input.type === 'RETURN_TO_SUPPLIER') {
      if (l.qcStatus !== 'REJECTED') return fail('returnRequiresRejected')
    } else if (input.type === 'SCRAP') {
      if (l.qcStatus !== 'REJECTED' && l.qcStatus !== 'EXPIRED') return fail('scrapRequiresBlocked')
      if (!input.reason?.trim()) return fail('reasonRequired')
    }
    if (l.stockStatus !== 'IN_STOCK') return fail('notMovable')
    if (input.quantity > l.quantity) return fail('insufficientLot', { available: l.quantity, unit: p?.unit ?? '' })
    const from = lotLocation(l)
    const prev = l.quantity
    l.quantity = +(l.quantity - input.quantity).toFixed(3)
    if (l.quantity <= 0) {
      l.quantity = 0
      l.stockStatus = input.type === 'DISPATCH' ? 'DISPATCHED' : input.type === 'RETURN_TO_SUPPLIER' ? 'RETURNED' : 'SCRAPPED'
      l.shelfId = null
      l.position = null
    }
    const to = input.type === 'DISPATCH' ? EXTERNAL.CUSTOMER : input.type === 'RETURN_TO_SUPPLIER' ? EXTERNAL.SUPPLIER : EXTERNAL.DISPOSAL
    record({
      type: input.type, operatorId, productId: l.productId, lotId: l.id, from, to, quantity: input.quantity,
      previousValue: String(prev), newValue: String(l.quantity), reference: input.reference?.trim() || null,
      reason: input.reason?.trim() || (input.type === 'DISPATCH' ? '§customerOrder' : null),
    })
    completeTasks(l.id, input.type === 'DISPATCH' ? ['READY_TO_SHIP', 'PUTAWAY'] : ['RETURN', 'PUTAWAY'], operatorId)
    after()
    const code = input.type === 'DISPATCH' ? 'dispatched' : input.type === 'RETURN_TO_SUPPLIER' ? 'returned' : 'scrapped'
    return done(code, { id: l.id, qty: input.quantity, unit: p?.unit ?? '' })
  }

  /* ------------------------------------------------ counting & adjustment */
  /**
   * Blind cycle count of one lot (the operator enters the physical quantity without seeing the system quantity).
   * - Match: recorded. A match that recounts an open discrepancy clears it (the first count was a counting error).
   * - Difference: an alert is raised and a second operator must recount (four-eyes principle).
   * - Difference confirmed by the recount: waits for a supervisor adjustment with a root cause.
   */
  function cycleCount(lotId: string, physicalQty: number, operatorId: string): OpResult<{ countId: string; diff: number; digital: number; status: string }> {
    if (!allowed(operatorId, 'count')) return denied('count')
    const l = lot(lotId)
    if (!l) return fail('unknownLot')
    if (!isOnHand(l) && l.stockStatus !== 'IN_STOCK') return fail('notMovable')
    if (typeof physicalQty !== 'number' || !Number.isFinite(physicalQty) || physicalQty < 0) return fail('invalidQuantity')
    const open = openDiscrepancies(S().counts, lotId)
    if (open.length >= 2) return fail('awaitingAdjustment', { id: lotId })
    if (open.some((c) => c.operatorId === operatorId)) return fail('recountOtherOperator', { id: lotId, op: open[0].operatorId })
    const trigger = triggerFor(countPlan(), S().counts, lotId)
    const diff = +(physicalQty - l.quantity).toFixed(3)
    const id = nextCountId(S())
    const ts = nowISO()
    const status = diff === 0 ? 'MATCH' : 'DISCREPANCY'
    S().counts.push({ id, lotId, ts, operatorId, digitalQty: l.quantity, physicalQty, diff, status, location: lotLocation(l), trigger, tag: l.tag })
    record({
      type: 'CYCLE_COUNT', operatorId, productId: l.productId, lotId, from: lotLocation(l), to: lotLocation(l), quantity: physicalQty,
      previousValue: String(l.quantity), newValue: String(physicalQty), reason: '§cycleCount', reference: trigger, status: diff === 0 ? 'COMPLETED' : 'WARNING',
    })
    const unit = product(l.productId)?.unit ?? ''
    const data = { countId: id, diff, digital: l.quantity, status: status as string }
    const sDiff = diff > 0 ? `+${diff}` : String(diff)
    if (open.length && diff === 0) {
      // The recount matches the system: the stock record was right, the first count was wrong.
      for (const c of open) c.status = 'CLEARED'
      for (const a of S().alerts)
        if (a.type === 'STOCK_DISCREPANCY' && a.lotId === lotId && a.status === 'OPEN') {
          a.status = 'RESOLVED'
          a.resolution = 'AUTO'
          a.resolvedAt = ts
          a.resolvedBy = operatorId
          a.note = '§recountCleared'
        }
      after()
      return done('recountCleared', { id: lotId }, { ...data, status: 'CLEARED' })
    }
    if (open.length) {
      after()
      return { ok: true, code: 'countConfirmed', params: { id: lotId, diff: sDiff, unit }, data }
    }
    if (diff !== 0) {
      raiseEventAlert('STOCK_DISCREPANCY', Math.abs(diff) / Math.max(l.quantity, 1) > 0.02 ? 'CRITICAL' : 'WARNING', `STOCK_DISCREPANCY:${id}`, l.productId, l.id, { digital: l.quantity, physical: physicalQty, diff, countId: id }, l.tag)
    }
    after()
    return diff === 0 ? done('countMatch', { id: lotId }, data) : { ok: true, code: 'countDiscrepancy', params: { id: lotId, diff: sDiff, unit }, data }
  }

  /**
   * Supervisor correction of a discrepancy confirmed by two counts. The root cause is required (Pareto of causes);
   * previous value, new value, cause, note and operator stay in the audit trail.
   */
  function adjustStock(lotId: string, newQty: number, cause: AdjustCause | '', note: string, operatorId: string): OpResult {
    const l = lot(lotId)
    if (!l) return fail('unknownLot')
    if (!allowed(operatorId, 'adjust')) {
      record({ type: 'BLOCKED', operatorId, productId: l.productId, lotId, previousValue: String(l.quantity), newValue: String(newQty), reason: 'ADJUST_ROLE_REQUIRED', status: 'BLOCKED' })
      return fail('adjustRoleRequired')
    }
    const open = openDiscrepancies(S().counts, lotId)
    if (open.length < 2) return fail('recountRequired', { id: lotId })
    if (typeof newQty !== 'number' || !Number.isFinite(newQty) || newQty < 0) return fail('invalidQuantity')
    if (!ADJUST_CAUSES.includes(cause as AdjustCause)) return fail('causeRequired')
    if (cause === 'OTHER' && !note.trim()) return fail('reasonRequired')
    if (newQty === l.quantity) return fail('noChange')
    const prev = l.quantity
    const from = lotLocation(l)
    l.quantity = newQty
    if (newQty === 0 && l.stockStatus === 'IN_STOCK') {
      l.shelfId = null
      l.position = null
    }
    const reason = `§cause.${cause}` + (note.trim() ? ` | ${note.trim()}` : '')
    record({
      type: 'ADJUSTMENT', operatorId, productId: l.productId, lotId, from, to: lotLocation(l) ?? from, quantity: +(newQty - prev).toFixed(3),
      previousValue: String(prev), newValue: String(newQty), reason, reference: open.map((c) => c.id).join(','),
    })
    const ts = nowISO()
    for (const c of open) {
      c.status = 'ADJUSTED'
      c.cause = cause as AdjustCause
    }
    for (const a of S().alerts)
      if (a.type === 'STOCK_DISCREPANCY' && a.lotId === lotId && a.status === 'OPEN') {
        a.status = 'RESOLVED'
        a.resolution = 'MANUAL'
        a.resolvedAt = ts
        a.resolvedBy = operatorId
        a.note = reason
      }
    after()
    return done('adjusted', { id: lotId, prev, next: newQty })
  }

  /* --------------------------------------------------------------- alerts */
  function resolveAlert(alertId: string, operatorId: string, note: string): OpResult {
    if (!allowed(operatorId, 'manageAlerts')) return denied('manageAlerts')
    const a = S().alerts.find((x) => x.id === alertId)
    if (!a) return fail('unknownAlert')
    if (a.status === 'RESOLVED') return fail('alreadyResolved')
    a.status = 'RESOLVED'
    a.resolution = 'MANUAL'
    a.resolvedAt = nowISO()
    a.resolvedBy = operatorId
    a.note = note.trim() || null
    record({ type: 'ALERT_RESOLVED', operatorId, productId: a.productId, lotId: a.lotId, previousValue: 'OPEN', newValue: 'RESOLVED', reason: note.trim() || null, reference: a.id, tag: a.tag })
    after()
    return done('alertResolved', { id: alertId })
  }

  function updateSettings(patch: Partial<Settings>, operatorId: string): OpResult {
    if (!allowed(operatorId, 'settings')) return denied('settings')
    const next = { ...S().settings, ...patch }
    if (!(next.expiryCriticalDays >= 0) || !(next.expiryWarningDays > next.expiryCriticalDays) || !(next.pendingQcMaxHours > 0)) return fail('invalidThresholds')
    const within = (v: number | undefined, [lo, hi]: readonly [number, number]) => v === undefined || (Number.isInteger(v) && v >= lo && v <= hi)
    if (!within(next.countPerDay, COUNT_LIMITS.perDay) || !within(next.countMaxDays, COUNT_LIMITS.maxDays)) return fail('invalidCountSettings')
    S().settings = next
    after()
    return done('settingsSaved')
  }

  function recordLocateTime(ms: number) {
    if (ms > 0 && ms < 600_000) S().locateTimesMs.push(Math.round(ms))
  }

  /* ---------------------------------------------------------------- reset */
  /** Replaces everything with the demonstration dataset (supervisor). */
  function resetAll(operatorId = 'SYSTEM') {
    const prev = store.getState().state
    const fresh = initialDemoState()
    runRules(fresh)
    pushEvent(fresh, { type: 'SYSTEM_RESET', operatorId, reason: '§masterReset' })
    fresh.rev = prev.rev
    store.setState({ today: todayISO() })
    publish(prev, fresh, 'reset')
  }

  /** Replaces the snapshot with data loaded from outside (database sync, preview). Never committed back. */
  function load(state: WarehouseState, src: DataSource) {
    store.setState({ state, source: src, today: todayISO() })
  }

  const api = {
    get state() { return S() },
    get today() { return today() },
    get source() { return store.getState().source },
    get products() { return S().products },
    get lots() { return S().lots },
    get events() { return S().events },
    get alerts() { return S().alerts },
    get notifications() { return S().notifications },
    get settings() { return S().settings },
    get productMap() { return productMap() },
    get lotMap() { return lotMap() },
    get onHand() { return onHand() },
    get openAlerts() { return openAlerts() },
    get occupancy() { return occupancy() },
    get kpis() { return kpis() },
    get countPlan() { return countPlan() },
    get abc() { return abcRows() },
    abcClass, storageFor,
    product, lot, lotsOfProduct, lotsAt, available, childLots, lotHistory, plan,
    registerProduct: action(registerProduct),
    receiveLot: action(receiveLot),
    qcDecision: action(qcDecision),
    moveLot: action(moveLot),
    putAway: action(putAway),
    productionPick: action(productionPick),
    supplyProduction: action(supplyProduction),
    exitStock: action(exitStock),
    cycleCount: action(cycleCount),
    adjustStock: action(adjustStock),
    resolveAlert: action(resolveAlert),
    updateSettings: action(updateSettings),
    recordLocateTime: action(recordLocateTime),
    markNotificationRead: action(markNotificationRead),
    markAllNotificationsRead: action(markAllNotificationsRead),
    resetAll,
    load,
    setCommitHandler: (h: CommitHandler | null) => (commitHandler = h),
    operators: DEMO_OPERATORS,
    location: (l: Lot | undefined | null) => (l ? locationLabel(l.shelfId, l.position) : null),
  }
  return { store, api }
}

export type WarehouseStore = ReturnType<typeof createWarehouse>['api']

/** Application-wide warehouse: demo preview while signed out, the shared database once signed in. */
export const warehouse = createWarehouse({ source: 'preview', state: initialDemoState() })

/**
 * Subscribes the component to the warehouse and returns the store API.
 * A new object identity is returned for every snapshot, so `useMemo([wh])` recomputes on change.
 */
export function useWarehouseStore(): WarehouseStore {
  const snap = useStore(warehouse.store)
  // `snap` is the dependency on purpose: one API object per published snapshot.
  return useMemo(() => Object.create(warehouse.api) as WarehouseStore, [snap])
}
