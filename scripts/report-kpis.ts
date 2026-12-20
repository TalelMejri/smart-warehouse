/**
 * Prints the PoC indicators of the technical report, computed by the app's own rules on the demo dataset.
 * Run: npx tsx scripts/report-kpis.ts
 */
import { buildDemoState } from '../src/data/seed'
import { computeKpis } from '../src/rules/kpi'
import { hitRates, recordAccuracy, rootCauses, stockAtRisk, fifoAdherence, qcLeadTimes, median } from '../src/rules/performance'
import { dailyCountPlan } from '../src/rules/countPlan'
import { evaluateConditions } from '../src/rules/alerts'
import { abcAnalysis } from '../src/rules/abc'
import { TOTAL_POSITIONS } from '../src/data/layout'

const now = new Date()
const today = now.toISOString().slice(0, 10)
const s = buildDemoState(now)
const k = computeKpis(s.lots, s.events, s.alerts, s.counts, s.locateTimesMs, today)
const plan = dailyCountPlan({ lots: s.lots, products: s.products, events: s.events, counts: s.counts, settings: s.settings, today })
const cond = evaluateConditions(s.products, s.lots, s.settings, today, now)
const byType: Record<string, number> = {}
for (const c of cond) byType[c.type] = (byType[c.type] ?? 0) + 1

console.log(JSON.stringify({
  today,
  dataset: { products: s.products.length, lots: s.lots.length, events: s.events.length, counts: s.counts.length, positions: TOTAL_POSITIONS },
  kpis: k,
  accuracy90: recordAccuracy(s.counts, today, 90),
  hitRates90: hitRates(s.counts, today, 90),
  rootCauses90: rootCauses(s.counts, today, 90),
  fifo90: fifoAdherence(s.events, today, 90),
  qcLeadMedianH: median(qcLeadTimes(s.events, today, 90)),
  atRisk: stockAtRisk(s.lots, s.products, today, s.settings.expiryWarningDays),
  plan: {
    tasks: plan.tasks.map((t) => `${t.lot.id}:${t.trigger}:${t.score.toFixed(2)}`),
    coverage: plan.coverage, overdue: plan.overdue, ranked: plan.ranking.length, awaiting: plan.awaiting.length,
  },
  alerts: byType,
  abc: abcAnalysis(s.products, s.events, today).map((r) => `${r.productId}:${r.cls}:${r.cumulative.toFixed(0)}`),
}, null, 1))
