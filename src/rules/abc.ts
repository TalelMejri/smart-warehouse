/**
 * ABC classification by rotation (storage location), as in the LogiSpark ABC method guide:
 *  1. picks per finished product over the last 12 months (ERP history + live dispatches),
 *  2. sort descending, 3. % of total and cumulative %,
 *  4. A up to 80 % cumulative, B up to 95 %, C the rest. New products without history start as B.
 * Hard rules (QC status, category, expiry) decide where a lot MAY go; ABC decides where it is BEST.
 */
import type { AbcClass, Product, WarehouseEvent } from '@/models/types'
import { daysBetween, dateOf } from '@/utils/date'

export const ABC_THRESHOLDS = { A: 80, B: 95 }
export const ABC_WINDOW_DAYS = 365

export interface AbcRow {
  productId: string
  /** Picks before go-live (ERP history). */
  baseline: number
  /** Dispatches recorded in the app within the window. */
  live: number
  picks: number
  share: number
  cumulative: number
  cls: AbcClass
  /** True when the product has no rotation history yet (classified B by convention). */
  isNew: boolean
}

export function abcAnalysis(products: Product[], events: WarehouseEvent[], today: string): AbcRow[] {
  // Tagged records (from earlier versions) never influence the slotting.
  const finished = products.filter((p) => p.category === 'FINISHED' && !p.tag)
  const live: Record<string, number> = {}
  for (const e of events) {
    if (e.type !== 'DISPATCH' || e.status !== 'COMPLETED' || !e.productId || e.tag) continue
    if (daysBetween(dateOf(e.ts), today) > ABC_WINDOW_DAYS) continue
    live[e.productId] = (live[e.productId] ?? 0) + 1
  }
  const rows = finished.map((p) => {
    const baseline = p.baselinePicks ?? 0
    const l = live[p.id] ?? 0
    return { productId: p.id, baseline, live: l, picks: baseline + l, isNew: p.baselinePicks === undefined && l === 0 }
  })
  const ranked = rows.filter((r) => !r.isNew).sort((a, b) => b.picks - a.picks || a.productId.localeCompare(b.productId))
  const total = ranked.reduce((s, r) => s + r.picks, 0)
  let cum = 0
  const out: AbcRow[] = ranked.map((r, i) => {
    const share = total ? (r.picks / total) * 100 : 0
    cum += share
    const cls: AbcClass = total === 0 ? 'B' : i === 0 || cum <= ABC_THRESHOLDS.A ? 'A' : cum <= ABC_THRESHOLDS.B ? 'B' : 'C'
    return { ...r, share, cumulative: cum, cls }
  })
  for (const r of rows.filter((x) => x.isNew)) out.push({ ...r, share: 0, cumulative: cum, cls: 'B' })
  return out
}

export const abcClassMap = (rows: AbcRow[]): Record<string, AbcClass> => Object.fromEntries(rows.map((r) => [r.productId, r.cls]))
