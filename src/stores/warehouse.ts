/**
 * Centralized simulation state. Every page reads from this store and every operation
 * goes through one of its actions, which:
 *   1. validates input and enforces the business rules (src/rules),
 *   2. mutates the state,
 *   3. records an audit event,
 *   4. re-runs the rule engine (expiry flags + alerts).
 * State is persisted to localStorage after each change.
 */
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type {
  Alert, AlertType, Category, ExitType, Lot, OpResult, Product, QcStatus, Settings, Severity, Unit, WarehouseEvent, WarehouseState, ZoneCode,
} from '@/models/types'
import { buildDemoState } from '@/data/seed'
import { EXTERNAL, OPERATORS, SHELF_MAP, SHELVES, ZONE_ORDER, locationLabel, operatorRole, zoneOfShelf } from '@/data/layout'
import { blockReasons, fifoCheck, fifoPlan, isOnHand, placementIssues, suggestLocation, type ExitMode } from '@/rules/stock'
import { availableQuantity } from '@/rules/alerts'
import { computeKpis } from '@/rules/kpi'
import { loadState, saveState } from '@/services/storage'
import { nextAlertId, nextCountId, nextLotId, pushEvent, runRules, lotLocation, type EventInput } from '@/services/engine'
import { addDays, addHours, nowISO, todayISO } from '@/utils/date'

const CATEGORY_PREFIX: Record<Category, string> = { RAW_MATERIAL: 'MP', PACKAGING: 'EM', SEMI_FINISHED: 'SF', FINISHED: 'PF' }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fail = (code: string, params?: OpResult['params'], extra: Partial<OpResult> = {}): OpResult<any> => ({ ok: false, code, params, ...extra })
const done = <T>(code: string, params?: OpResult['params'], data?: T): OpResult<T> => ({ ok: true, code, params, data })

export const useWarehouseStore = defineStore('warehouse', () => {
  const state = ref<WarehouseState>(loadState() ?? initialState())
  const today = ref(todayISO())

  function initialState(): WarehouseState {
    const s = buildDemoState()
    s.kpiStart = computeKpis(s.lots, s.events, s.alerts, s.counts, s.locateTimesMs, todayISO())
    return s
  }

  /* ----------------------------------------------------------- persistence */
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  watch(
    state,
    (s) => {
      clearTimeout(saveTimer)
      saveTimer = setTimeout(() => saveState(s), 250)
    },
    { deep: true },
  )

  /** Daily rule check: re-evaluate when the calendar day changes while the app is open. */
  function tick() {
    const t = todayISO()
    if (t !== today.value) today.value = t
    runRules(state.value)
  }
  runRules(state.value)
  if (typeof window !== 'undefined') window.setInterval(tick, 60_000)

  /* --------------------------------------------------------------- getters */
  const products = computed(() => state.value.products)
  const lots = computed(() => state.value.lots)
  const events = computed(() => state.value.events)
  const alerts = computed(() => state.value.alerts)
  const settings = computed(() => state.value.settings)

  const productMap = computed(() => Object.fromEntries(state.value.products.map((p) => [p.id, p])) as Record<string, Product>)
  const lotMap = computed(() => Object.fromEntries(state.value.lots.map((l) => [l.id, l])) as Record<string, Lot>)
  const onHand = computed(() => state.value.lots.filter(isOnHand))
  const openAlerts = computed(() => state.value.alerts.filter((a) => a.status === 'OPEN'))

  const occupancy = computed(() => {
    const byShelf: Record<string, Lot[]> = {}
    for (const l of onHand.value) if (l.shelfId) (byShelf[l.shelfId] ??= []).push(l)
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

  const kpis = computed(() => computeKpis(state.value.lots, state.value.events, state.value.alerts, state.value.counts, state.value.locateTimesMs, today.value))

  const product = (id: string | null | undefined) => (id ? productMap.value[id] : undefined)
  const lot = (id: string | null | undefined) => (id ? lotMap.value[id] : undefined)
  const lotsOfProduct = (productId: string) => state.value.lots.filter((l) => l.productId === productId)
  const lotsAt = (shelf: string) => onHand.value.filter((l) => l.shelfId === shelf)
  const available = (productId: string) => availableQuantity(productId, state.value.lots, today.value)
  const childLots = (lotId: string) => state.value.lots.filter((l) => l.parentLotId === lotId)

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
    return state.value.events.filter((e) => e.lotId && ids.has(e.lotId)).sort((a, b) => a.ts.localeCompare(b.ts))
  }

  const plan = (productId: string, qty: number, mode: ExitMode) =>
    fifoPlan(lotsOfProduct(productId), product(productId), qty, today.value, mode)

  /* ------------------------------------------------------------- internals */
  function record(e: EventInput) {
    const l = e.lotId ? lot(e.lotId) : undefined
    const p = e.productId ? product(e.productId) : undefined
    return pushEvent(state.value, { ...e, tag: e.tag ?? l?.tag ?? p?.tag })
  }
  function after() {
    runRules(state.value)
  }
  function raiseEventAlert(type: AlertType, severity: Severity, key: string, productId: string | null, lotId: string | null, data: Alert['data'], tag?: string) {
    const a: Alert = {
      id: nextAlertId(state.value), key, type, severity, productId, lotId, createdAt: nowISO(), status: 'OPEN',
      resolvedAt: null, resolvedBy: null, resolution: null, note: null, conditionCleared: false, data, tag,
    }
    state.value.alerts.push(a)
    return a
  }
  const validQty = (q: unknown) => typeof q === 'number' && Number.isFinite(q) && q > 0
  function freePosition(zone: ZoneCode, l: Pick<Lot, 'id' | 'qcStatus' | 'shelfId' | 'position' | 'expiryDate'>, p?: Product) {
    return suggestLocation(l, p, zone, state.value.lots, today.value)
  }

  /* ------------------------------------------------------------- products */
  function registerProduct(
    input: { name: string; category: Category; unit: Unit; supplier: string; minStock: number; shelfLifeDays: number | null; tag?: string },
    operatorId: string,
  ): OpResult<Product> {
    const name = input.name?.trim()
    if (!name || name.length < 3) return fail('invalidName')
    if (!input.supplier?.trim()) return fail('supplierRequired')
    if (!(input.minStock >= 0)) return fail('invalidQuantity')
    if (input.shelfLifeDays !== null && !(input.shelfLifeDays > 0)) return fail('invalidShelfLife')
    if (state.value.products.some((p) => p.name.toLowerCase() === name.toLowerCase())) return fail('duplicateProduct', { name })
    const prefix = `${CATEGORY_PREFIX[input.category]}-2026-`
    const n = state.value.products.filter((p) => p.id.startsWith(prefix)).map((p) => Number(p.id.slice(prefix.length)) || 0)
    const id = `${prefix}${String(Math.max(0, ...n) + 1).padStart(3, '0')}`
    const p: Product = { id, name, category: input.category, unit: input.unit, supplier: input.supplier.trim(), minStock: input.minStock, shelfLifeDays: input.shelfLifeDays, createdAt: nowISO(), tag: input.tag }
    state.value.products.push(p)
    record({ type: 'PRODUCT_REGISTERED', operatorId, productId: id, newValue: name, tag: input.tag })
    after()
    return done('productRegistered', { id }, p)
  }

  /* ----------------------------------------------------------- reception */
  function receiveLot(
    input: { productId: string; quantity: number; supplier?: string; manufacturedAt?: string | null; expiryDate?: string | null; reference?: string; zone?: 'REC' | 'QCQ'; tag?: string },
    operatorId: string,
  ): OpResult<Lot> {
    const p = product(input.productId)
    if (!p) return fail('unknownProduct')
    if (!validQty(input.quantity)) return fail('invalidQuantity')
    const mfg = input.manufacturedAt || null
    const expiry = input.expiryDate === undefined ? (p.shelfLifeDays ? addDays(today.value, p.shelfLifeDays) : null) : input.expiryDate || null
    if (expiry && expiry < today.value) return fail('expiredOnReceipt', { expiry })
    if (expiry && mfg && expiry < mfg) return fail('expiryBeforeMfg')
    if (mfg && mfg > today.value) return fail('mfgInFuture')
    const zone = input.zone ?? 'REC'
    const id = nextLotId(state.value)
    const draft = { id, qcStatus: 'PENDING_QC' as QcStatus, shelfId: null, position: null, expiryDate: expiry }
    const pos = freePosition(zone, draft, p)
    if (!pos) {
      state.value.counters.lot -= 1
      return fail('noSpace', { zone })
    }
    const ts = nowISO()
    const l: Lot = {
      id, lotNumber: id, productId: p.id, supplier: input.supplier?.trim() || p.supplier, receivedAt: ts, manufacturedAt: mfg, expiryDate: expiry,
      quantity: input.quantity, initialQuantity: input.quantity, shelfId: pos.shelf, position: pos.position, qcStatus: 'PENDING_QC',
      stockStatus: 'IN_STOCK', parentLotId: null, qcBy: null, qcAt: null, reference: input.reference?.trim() || null, note: null, tag: input.tag,
    }
    state.value.lots.push(l)
    record({
      type: 'RECEIPT', operatorId, productId: p.id, lotId: id, from: p.supplier === 'In-house production' ? EXTERNAL.PRODUCTION_LINE : EXTERNAL.SUPPLIER,
      to: lotLocation(l), quantity: l.quantity, newValue: 'PENDING_QC', reference: l.reference,
    })
    after()
    return done('lotReceived', { id, location: lotLocation(l)! }, l)
  }

  function inspectLot(lotId: string, operatorId: string): OpResult {
    const l = lot(lotId)
    if (!l) return fail('unknownLot')
    if (l.qcStatus !== 'PENDING_QC' || zoneOfShelf(l.shelfId) !== 'REC') return fail('notInReceiving')
    const pos = freePosition('INS', l, product(l.productId))
    if (!pos) return fail('noSpace', { zone: 'INS' })
    const from = lotLocation(l)
    l.shelfId = pos.shelf
    l.position = pos.position
    record({ type: 'INSPECTION', operatorId, productId: l.productId, lotId, from, to: lotLocation(l), quantity: l.quantity, newValue: 'CONFORM', reason: '§inspectionConform' })
    after()
    return done('inspected', { id: lotId, location: lotLocation(l)! })
  }

  /* -------------------------------------------------------------- quality */
  function qcDecision(lotId: string, decision: 'APPROVED' | 'REJECTED', operatorId: string, reason: string): OpResult {
    const l = lot(lotId)
    if (!l) return fail('unknownLot')
    if (operatorRole(operatorId) !== 'QC_INSPECTOR') {
      record({ type: 'BLOCKED', operatorId, productId: l.productId, lotId, previousValue: l.qcStatus, newValue: decision, reason: 'QC_ROLE_REQUIRED', status: 'BLOCKED' })
      return fail('qcRoleRequired')
    }
    if (l.qcStatus !== 'PENDING_QC') return fail('notPending', { status: l.qcStatus })
    if (decision === 'APPROVED' && l.expiryDate && l.expiryDate < today.value) return fail('expiredCannotApprove')
    if (decision === 'REJECTED' && !reason.trim()) return fail('reasonRequired')
    l.qcStatus = decision
    l.qcBy = operatorId
    l.qcAt = nowISO()
    record({
      type: 'QC_DECISION', operatorId, productId: l.productId, lotId, from: lotLocation(l), to: lotLocation(l), quantity: l.quantity,
      previousValue: 'PENDING_QC', newValue: decision, reason: reason.trim() || (decision === 'APPROVED' ? '§qcConform' : '§qcNonConform'),
    })
    after()
    return done(decision === 'APPROVED' ? 'qcApproved' : 'qcRejected', { id: lotId })
  }

  /* ------------------------------------------------------------ movements */
  function moveLot(lotId: string, shelf: string, position: number, operatorId: string, reason = ''): OpResult {
    const l = lot(lotId)
    if (!l) return fail('unknownLot')
    if (!isOnHand(l)) return fail('notMovable')
    const issues = placementIssues(l, product(l.productId), shelf, position, state.value.lots, today.value)
    if (issues.length) return fail('placementBlocked', { issues: issues.join(',') })
    const from = lotLocation(l)
    const fromZone = zoneOfShelf(l.shelfId)
    const toZone = SHELF_MAP[shelf].zone
    l.shelfId = shelf
    l.position = position
    const isPutaway = (!fromZone || ['REC', 'INS', 'QCQ'].includes(fromZone)) && ['RM', 'SF', 'FG', 'RET'].includes(toZone)
    record({
      type: isPutaway ? 'PUTAWAY' : 'TRANSFER', operatorId, productId: l.productId, lotId, from: from ?? '—', to: lotLocation(l), quantity: l.quantity,
      reason: reason.trim() || (isPutaway ? (toZone === 'RET' ? '§toReturns' : '§putaway') : '§relocation'),
    })
    after()
    return done('moved', { id: lotId, location: lotLocation(l)! })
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
    const p = product(input.productId)
    if (!p) return fail('unknownProduct')
    if (!validQty(input.quantity)) return fail('invalidQuantity')
    if (p.category === 'FINISHED') return fail('wrongFlow')
    const pl = plan(p.id, input.quantity, 'PICK')
    let allocations: { lot: Lot; qty: number }[]
    if (input.lotId) {
      const l = lot(input.lotId)
      if (!l || l.productId !== p.id) return fail('unknownLot')
      const reasons = blockReasons(l, p, today.value, 'PICK')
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
        raiseEventAlert('FIFO_VIOLATION', 'WARNING', `FIFO_VIOLATION:${state.value.counters.event}`, p.id, l.id, { picked: l.id, recommended: fifo.recommendedLotId ?? '', reference: input.reference ?? '' }, l.tag)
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
          if (!taken.has(k) && !state.value.lots.some((x) => isOnHand(x) && x.shelfId === sh.id && x.position === pos)) return { shelf: sh.id, position: pos, k }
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
      state.value.lots.push(sub)
      record({ type: 'PRODUCTION_PICK', operatorId, productId: p.id, lotId: subId, from, to: lotLocation(sub), quantity: qty, previousValue: String(prev), newValue: String(l.quantity), reference: sub.reference, reason: input.lotId ? null : '§fifoPlan' })
      subLots.push(subId)
    })
    after()
    return done('picked', { count: subLots.length, lots: subLots.join(', ') }, { subLots })
  }

  function supplyProduction(subLotId: string, operatorId: string): OpResult {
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
    const l = lot(input.lotId)
    if (!l) return fail('unknownLot')
    const p = product(l.productId)
    if (!validQty(input.quantity)) return fail('invalidQuantity')
    if (input.type === 'DISPATCH') {
      const reasons = blockReasons(l, p, today.value, 'DISPATCH')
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
        raiseEventAlert('FIFO_VIOLATION', 'WARNING', `FIFO_VIOLATION:${state.value.counters.event}`, l.productId, l.id, { picked: l.id, recommended: fifo.recommendedLotId ?? '', reference: input.reference ?? '' }, l.tag)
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
    after()
    const code = input.type === 'DISPATCH' ? 'dispatched' : input.type === 'RETURN_TO_SUPPLIER' ? 'returned' : 'scrapped'
    return done(code, { id: l.id, qty: input.quantity, unit: p?.unit ?? '' })
  }

  /* ------------------------------------------------ counting & adjustment */
  function cycleCount(lotId: string, physicalQty: number, operatorId: string): OpResult<{ countId: string; diff: number }> {
    const l = lot(lotId)
    if (!l) return fail('unknownLot')
    if (!isOnHand(l) && l.stockStatus !== 'IN_STOCK') return fail('notMovable')
    if (typeof physicalQty !== 'number' || !Number.isFinite(physicalQty) || physicalQty < 0) return fail('invalidQuantity')
    const diff = +(physicalQty - l.quantity).toFixed(3)
    const id = nextCountId(state.value)
    state.value.counts.push({ id, lotId, ts: nowISO(), operatorId, digitalQty: l.quantity, physicalQty, diff, status: diff === 0 ? 'MATCH' : 'DISCREPANCY', tag: l.tag })
    record({
      type: 'CYCLE_COUNT', operatorId, productId: l.productId, lotId, from: lotLocation(l), to: lotLocation(l), quantity: physicalQty,
      previousValue: String(l.quantity), newValue: String(physicalQty), reason: '§cycleCount', status: diff === 0 ? 'COMPLETED' : 'WARNING',
    })
    if (diff !== 0) {
      raiseEventAlert('STOCK_DISCREPANCY', Math.abs(diff) / Math.max(l.quantity, 1) > 0.02 ? 'CRITICAL' : 'WARNING', `STOCK_DISCREPANCY:${id}`, l.productId, l.id, { digital: l.quantity, physical: physicalQty, diff, countId: id }, l.tag)
    }
    after()
    const unit = product(l.productId)?.unit ?? ''
    return diff === 0 ? done('countMatch', { id: lotId }, { countId: id, diff }) : { ok: true, code: 'countDiscrepancy', params: { id: lotId, diff: diff > 0 ? `+${diff}` : String(diff), unit }, data: { countId: id, diff } }
  }

  function adjustStock(lotId: string, newQty: number, reason: string, operatorId: string): OpResult {
    const l = lot(lotId)
    if (!l) return fail('unknownLot')
    if (operatorRole(operatorId) !== 'SUPERVISOR') {
      record({ type: 'BLOCKED', operatorId, productId: l.productId, lotId, previousValue: String(l.quantity), newValue: String(newQty), reason: 'ADJUST_ROLE_REQUIRED', status: 'BLOCKED' })
      return fail('adjustRoleRequired')
    }
    if (typeof newQty !== 'number' || !Number.isFinite(newQty) || newQty < 0) return fail('invalidQuantity')
    if (!reason.trim()) return fail('reasonRequired')
    if (newQty === l.quantity) return fail('noChange')
    const prev = l.quantity
    l.quantity = newQty
    if (newQty === 0 && l.stockStatus === 'IN_STOCK') {
      l.shelfId = null
      l.position = null
    }
    record({ type: 'ADJUSTMENT', operatorId, productId: l.productId, lotId, from: lotLocation(l), to: lotLocation(l), quantity: newQty - prev, previousValue: String(prev), newValue: String(newQty), reason: reason.trim() })
    const ts = nowISO()
    for (const c of state.value.counts) if (c.lotId === lotId && c.status === 'DISCREPANCY') c.status = 'ADJUSTED'
    for (const a of state.value.alerts)
      if (a.type === 'STOCK_DISCREPANCY' && a.lotId === lotId && a.status === 'OPEN') {
        a.status = 'RESOLVED'
        a.resolution = 'MANUAL'
        a.resolvedAt = ts
        a.resolvedBy = operatorId
        a.note = reason.trim()
      }
    after()
    return done('adjusted', { id: lotId, prev, next: newQty })
  }

  /* --------------------------------------------------------------- alerts */
  function resolveAlert(alertId: string, operatorId: string, note: string): OpResult {
    const a = state.value.alerts.find((x) => x.id === alertId)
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

  function updateSettings(patch: Partial<Settings>): OpResult {
    const next = { ...state.value.settings, ...patch }
    if (!(next.expiryCriticalDays >= 0) || !(next.expiryWarningDays > next.expiryCriticalDays) || !(next.pendingQcMaxHours > 0)) return fail('invalidThresholds')
    state.value.settings = next
    after()
    return done('settingsSaved')
  }

  function recordLocateTime(ms: number) {
    if (ms > 0 && ms < 600_000) state.value.locateTimesMs.push(Math.round(ms))
  }

  /* ------------------------------------------------- simulation lab helpers */
  /** Creates a lot that already went through receipt/QC/storage in the past (used by lab scenarios). */
  function labStoredLot(
    input: { productId: string; quantity: number; receivedDaysAgo: number; expiryDate: string | null; zone: ZoneCode; tag: string; qc?: QcStatus },
  ): OpResult<Lot> {
    const p = product(input.productId)
    if (!p) return fail('unknownProduct')
    const id = nextLotId(state.value)
    const received = new Date(Date.now() - input.receivedDaysAgo * 86_400_000)
    received.setHours(8, 30, 0, 0)
    const r = received.toISOString()
    const qc = input.qc ?? 'APPROVED'
    const draft = { id, qcStatus: qc, shelfId: null, position: null, expiryDate: null }
    const pos = freePosition(input.zone, draft, p)
    if (!pos) {
      state.value.counters.lot -= 1
      return fail('noSpace', { zone: input.zone })
    }
    const l: Lot = {
      id, lotNumber: id, productId: p.id, supplier: p.supplier, receivedAt: r, manufacturedAt: addDays(r.slice(0, 10), -15), expiryDate: input.expiryDate,
      quantity: input.quantity, initialQuantity: input.quantity, shelfId: pos.shelf, position: pos.position, qcStatus: qc, stockStatus: 'IN_STOCK',
      parentLotId: null, qcBy: 'QC-01', qcAt: addHours(r, 5), reference: `BL-LAB-${id.slice(4)}`, note: null, tag: input.tag,
    }
    state.value.lots.push(l)
    record({ ts: r, type: 'RECEIPT', operatorId: 'REC-01', productId: p.id, lotId: id, from: EXTERNAL.SUPPLIER, to: 'REC-Z01-S02-P2', quantity: l.quantity, newValue: 'PENDING_QC', reference: l.reference })
    record({ ts: addHours(r, 5), type: 'QC_DECISION', operatorId: 'QC-01', productId: p.id, lotId: id, from: 'QCQ-Z02-S02-P2', to: 'QCQ-Z02-S02-P2', quantity: l.quantity, previousValue: 'PENDING_QC', newValue: qc, reason: '§qcConform' })
    record({ ts: addHours(r, 7), type: 'PUTAWAY', operatorId: 'WH-01', productId: p.id, lotId: id, from: 'QCQ-Z02-S02-P2', to: lotLocation(l), quantity: l.quantity, reason: '§putaway' })
    state.value.events.sort((a, b) => a.ts.localeCompare(b.ts) || a.id.localeCompare(b.id))
    after()
    return done('lotReceived', { id, location: lotLocation(l)! }, l)
  }

  function ensureLabProduct(tag: string, name: string, category: Category, unit: Unit, shelfLifeDays: number | null): Product {
    const existing = state.value.products.find((p) => p.tag === tag)
    if (existing) return existing
    const r = registerProduct({ name, category, unit, supplier: 'Alpha Industrial Supplies', minStock: 0, shelfLifeDays, tag }, 'SUP-01')
    return r.data!
  }

  /* ---------------------------------------------------------------- reset */
  function resetScenario(tag: string, operatorId: string) {
    const s = state.value
    s.products = s.products.filter((p) => p.tag !== tag)
    s.lots = s.lots.filter((l) => l.tag !== tag)
    s.events = s.events.filter((e) => e.tag !== tag)
    s.alerts = s.alerts.filter((a) => a.tag !== tag)
    s.counts = s.counts.filter((c) => c.tag !== tag)
    record({ type: 'SCENARIO_RESET', operatorId, reference: tag })
    after()
  }

  function resetAll() {
    const fresh = initialState()
    state.value = fresh
    today.value = todayISO()
    record({ type: 'SYSTEM_RESET', operatorId: 'SYSTEM', reason: '§masterReset' })
  }

  /* ------------------------------------------- simulated ERP bridge */
  function markExported(ids: string[], operatorId: string) {
    const ts = nowISO()
    let n = 0
    for (const e of state.value.events) if (ids.includes(e.id) && !e.exportedAt) (e.exportedAt = ts), n++
    record({ type: 'ERP_EXPORT', operatorId, quantity: n, reason: '§erpExport' })
    return done('exported', { count: n })
  }

  return {
    state, today, products, lots, events, alerts, settings, productMap, lotMap, onHand, openAlerts, occupancy, kpis,
    product, lot, lotsOfProduct, lotsAt, available, childLots, lotHistory, plan,
    registerProduct, receiveLot, inspectLot, qcDecision, moveLot, productionPick, supplyProduction, exitStock,
    cycleCount, adjustStock, resolveAlert, updateSettings, recordLocateTime, labStoredLot, ensureLabProduct,
    resetScenario, resetAll, markExported, operators: OPERATORS,
    location: (l: Lot | undefined) => (l ? locationLabel(l.shelfId, l.position) : null),
  }
})

export type WarehouseStore = ReturnType<typeof useWarehouseStore>
