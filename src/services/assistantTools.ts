/**
 * The assistant's tools, executed in the browser on the warehouse snapshot the signed-in employee already
 * reads (same Firestore rules as the pages). All read-only. Inputs come from the model: validate them.
 */
import { warehouse } from '@/stores/warehouse'
import { useSession } from '@/services/session'
import { t } from '@/i18n'
import { blockReasons, daysToExpiry, isExpired, isOnHand } from '@/rules/stock'
import { SEVERITY_RANK } from '@/rules/alerts'
import { RISK_FACTORS, RISK_WEIGHTS } from '@/rules/countPlan'
import {
  fifoAdherence, hitRates, median, openDiscrepancies, qcCompliance, qcLeadTimes, recordAccuracy, rootCauses, stockAtRisk,
} from '@/rules/performance'
import { MOVEMENT_TYPES } from '@/rules/kpi'
import { dateOf } from '@/utils/date'
import type { Lot } from '@/models/types'

type Input = Record<string, unknown>
const str = (v: unknown, max = 80) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const int = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : null)

function lotLine(l: Lot) {
  const wh = warehouse.api
  const p = wh.product(l.productId)
  return {
    lot: l.id,
    product: `${p?.name ?? l.productId} (${l.productId})`,
    location: wh.location(l) ?? 'no location',
    quantity: `${l.quantity} ${p?.unit ?? ''}`.trim(),
    qc_status: l.qcStatus,
    stock_status: l.stockStatus,
    expiry: l.expiryDate,
    days_to_expiry: daysToExpiry(l, wh.today),
  }
}

const TOOLS: Record<string, (input: Input) => unknown> = {
  warehouse_summary() {
    const wh = warehouse.api
    const onHand = wh.onHand
    const today = wh.today
    const open = wh.openAlerts
    return {
      today,
      lots_on_hand: onHand.length,
      pending_qc: onHand.filter((l) => l.qcStatus === 'PENDING_QC').map((l) => l.id),
      expired_on_hand: onHand.filter((l) => isExpired(l, today) || l.qcStatus === 'EXPIRED').map((l) => l.id),
      expiring_within_30_days: onHand.filter((l) => { const d = daysToExpiry(l, today); return d !== null && d >= 0 && d <= 30 }).map((l) => l.id),
      open_alerts: { critical: open.filter((a) => a.severity === 'CRITICAL').length, warning: open.filter((a) => a.severity === 'WARNING').length, info: open.filter((a) => a.severity === 'INFO').length },
      occupancy_by_zone: wh.occupancy.zones.map((z) => ({ zone: z.code, used: z.used, total: z.total })),
      movements_today: wh.events.filter((e) => MOVEMENT_TYPES.includes(e.type) && e.status === 'COMPLETED' && dateOf(e.ts) === today).length,
      count_plan_today: { to_count: wh.countPlan.tasks.length, done: wh.countPlan.done.length },
    }
  },

  search_stock(input) {
    const q = str(input.query)
    if (!q) throw new Error('query is required')
    const wh = warehouse.api
    const words = q.toLowerCase().split(/\s+/)
    const match = (l: Lot) => {
      const p = wh.product(l.productId)
      const hay = `${l.id} ${l.productId} ${p?.name ?? ''} ${l.supplier} ${wh.location(l) ?? ''} ${l.reference ?? ''}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    }
    const lots = wh.lots.filter((l) => isOnHand(l) && match(l)).slice(0, 15)
    const products = wh.products.filter((p) => words.every((w) => `${p.id} ${p.name} ${p.supplier}`.toLowerCase().includes(w))).slice(0, 10)
    return {
      lots_on_hand: lots.map(lotLine),
      products: products.map((p) => ({ id: p.id, name: p.name, category: p.category, available: wh.available(p.id), unit: p.unit, min_stock: p.minStock, abc_class: p.category === 'FINISHED' ? wh.abcClass(p.id) : null })),
      note: lots.length ? undefined : 'No lot on hand matches. Lots already consumed or dispatched are not listed.',
    }
  },

  get_lot(input) {
    const id = str(input.lot_id, 30)?.toUpperCase()
    const wh = warehouse.api
    const l = id ? wh.lot(id) : undefined
    if (!l) throw new Error(`Lot ${id ?? ''} not found`)
    const p = wh.product(l.productId)
    return {
      ...lotLine(l),
      supplier: l.supplier,
      received_at: l.receivedAt,
      qc_decision: l.qcBy ? { by: l.qcBy, at: l.qcAt } : null,
      parent_lot: l.parentLotId,
      can_dispatch: blockReasons(l, p, wh.today, 'DISPATCH'),
      can_pick_for_production: blockReasons(l, p, wh.today, 'PICK'),
      last_events: wh.lotHistory(l.id).slice(-12).map((e) => ({ at: e.ts, type: e.type, by: e.operatorId, from: e.from, to: e.to, quantity: e.quantity, status: e.status })),
      note: 'can_dispatch / can_pick_for_production list blocking reasons; an empty list means allowed.',
    }
  },

  list_alerts(input) {
    const sev = str(input.severity, 10)
    const wh = warehouse.api
    return [...wh.openAlerts]
      .filter((a) => !sev || sev === 'ANY' || a.severity === sev)
      .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 25)
      .map((a) => ({ id: a.id, type: a.type, severity: a.severity, lot: a.lotId, product: a.productId, since: a.createdAt, recommended_action: t(`alertAction.${a.type}`) }))
  },

  expiring_stock(input) {
    const days = int(input.days, 0, 365) ?? 30
    const wh = warehouse.api
    return wh.onHand
      .map((l) => ({ l, d: daysToExpiry(l, wh.today) }))
      .filter((x) => x.d !== null && x.d <= days)
      .sort((a, b) => (a.d ?? 0) - (b.d ?? 0))
      .slice(0, 30)
      .map(({ l }) => {
        const cost = wh.product(l.productId)?.unitCost
        return { ...lotLine(l), value_tnd: cost === undefined ? null : Math.round(l.quantity * cost) }
      })
  },

  count_plan() {
    const plan = warehouse.api.countPlan
    return {
      capacity_per_day: plan.capacity,
      to_count: plan.tasks.map((x) => ({ location: x.location, lot: x.lot.id, reason: x.trigger, risk_score: x.score, recount_not_by: x.recountExcludes })),
      counted_today: plan.done.map((d) => ({ location: d.location, lot: d.count.lotId, result: d.count.status, by: d.count.operatorId })),
      waiting_for_supervisor_adjustment: plan.awaiting.map((r) => ({ location: r.location, lot: r.lot.id })),
      coverage_180_days_pct: Math.round(plan.coverage),
      overdue_locations: plan.overdue,
    }
  },

  explain_risk(input) {
    const id = str(input.lot_id, 30)?.toUpperCase()
    const r = warehouse.api.countPlan.ranking.find((x) => x.lot.id === id)
    if (!r) throw new Error(`${id ?? 'This lot'} is not on a counted location (not in stock or without a location)`)
    return {
      location: r.location,
      risk_score: r.score,
      factors: RISK_FACTORS.map((k) => ({ factor: k, weight: RISK_WEIGHTS[k], normalized: Number(r.factors[k].toFixed(2)), points: Number((RISK_WEIGHTS[k] * r.factors[k]).toFixed(2)) })),
      measured: r.details,
      mandatory_triggers: r.triggers,
    }
  },

  my_tasks() {
    const role = useSession.getState().profile?.role
    return warehouse.api.notifications
      .filter((n) => n.status === 'OPEN' && n.role === role)
      .slice(-20)
      .map((n) => ({ type: n.type, lot: n.lotId, product: n.productId, since: n.ts, details: n.params }))
  },

  performance_kpis(input) {
    if (useSession.getState().profile?.role !== 'SUPERVISOR') throw new Error('Only supervisors can see the KPIs.')
    const days = int(input.days, 1, 365) ?? 90
    const wh = warehouse.api
    const today = wh.today
    const plan = wh.countPlan
    const risk = stockAtRisk(wh.lots, wh.products, today, wh.settings.expiryWarningDays)
    return {
      period_days: days,
      record_accuracy: recordAccuracy(wh.state.counts, today, days),
      target_accuracy_pct: 95,
      coverage_180_days_pct: Math.round(plan.coverage),
      overdue_locations: plan.overdue,
      qc_lead_time_median_hours: median(qcLeadTimes(wh.events, today, days)),
      qc_compliance: qcCompliance(wh.lots, wh.events, today, days),
      fifo_adherence: fifoAdherence(wh.events, today, days),
      open_discrepancies: openDiscrepancies(wh.alerts),
      expired_value_tnd: Math.round(risk.expiredValue),
      expiring_value_tnd: Math.round(risk.expiringValue),
      hit_rate_by_selection: hitRates(wh.state.counts, today, days),
      root_causes: rootCauses(wh.state.counts, today, days),
    }
  },
}

/** Runs one tool call; errors become `is_error` results the model can explain. */
export function runTool(name: string, input: unknown): { content: string; is_error?: boolean } {
  const fn = TOOLS[name]
  if (!fn) return { content: `Unknown tool ${name}`, is_error: true }
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return { content: 'INVALID_JSON: input must be an object', is_error: true }
  try {
    return { content: JSON.stringify(fn(input as Input)) }
  } catch (e) {
    return { content: (e as Error).message || 'Tool failed', is_error: true }
  }
}
