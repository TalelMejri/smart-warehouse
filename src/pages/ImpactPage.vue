<script setup lang="ts">
import { computed, onMounted, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { Target, FlaskConical, Cpu, Coins, Leaf, Ruler, TrendingUp, TrendingDown, Minus } from 'lucide-vue-next'
import type { KpiValues } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useDemoStore } from '@/stores/demo'
import { useFormat } from '@/composables/useFormat'
import { MOVEMENT_TYPES, PAPER_SLIP } from '@/rules/kpi'
import PageHeader from '@/components/ui/PageHeader.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const demo = useDemoStore()
const f = useFormat()
onMounted(() => demo.signal('impactViewed'))

type Key = keyof Omit<KpiValues, 'digitalMovements'>
interface Kpi { key: Key; unit: 'pct' | 's' | 'n'; better: 'up' | 'down' | 'band' }
const KPIS: Kpi[] = [
  { key: 'inventoryAccuracy', unit: 'pct', better: 'up' },
  { key: 'avgLocateSeconds', unit: 's', better: 'down' },
  { key: 'traceability', unit: 'pct', better: 'up' },
  { key: 'qcCompliance', unit: 'pct', better: 'up' },
  { key: 'expiryDetection', unit: 'pct', better: 'up' },
  { key: 'paperMovements', unit: 'n', better: 'down' },
  { key: 'discrepancies', unit: 'n', better: 'down' },
  { key: 'occupancy', unit: 'pct', better: 'band' },
]
const k = computed(() => wh.kpis)
const start = computed(() => wh.state.kpiStart)
const fmt = (v: number | null | undefined, unit: Kpi['unit']) => (v === null || v === undefined ? '—' : unit === 'pct' ? f.pct(v) : unit === 's' ? `${f.num(v, 1)} s` : f.num(v, 0))
function delta(key: Key) {
  const a = start.value?.[key]
  const b = k.value[key]
  if (a === null || a === undefined || b === null || b === undefined) return null
  const d = (b as number) - (a as number)
  return Math.abs(d) < 0.05 ? 0 : d
}

/* Technical indicators straight from the event log */
const tech = computed(() => {
  const ev = wh.events
  const lotsCount = wh.lots.length || 1
  return {
    digital: k.value.digitalMovements,
    blocked: ev.filter((e) => e.type === 'BLOCKED').length,
    fifoOverrides: ev.filter((e) => e.type === 'FIFO_OVERRIDE').length,
    picks: ev.filter((e) => e.type === 'PRODUCTION_PICK').length,
    alertsRaised: wh.alerts.length,
    alertsResolved: wh.alerts.filter((a) => a.status === 'RESOLVED').length,
    eventsPerLot: ev.filter((e) => e.lotId).length / lotsCount,
    expiryFlags: ev.filter((e) => e.type === 'EXPIRY_FLAG').length,
  }
})
const slips = computed(() => {
  const m: Record<string, number> = { ENTRY: 0, EXIT: 0, TRANSFER: 0, PICKING: 0 }
  for (const e of wh.events) if (MOVEMENT_TYPES.includes(e.type) && e.status === 'COMPLETED' && PAPER_SLIP[e.type]) m[PAPER_SLIP[e.type]!]++
  return m
})

/* Assumption-based estimator — every input is an assumption to replace with measured values */
const a = reactive({ searchesPerDay: 15, searchMinAsIs: 6, searchMinToBe: 1, movementsPerDay: 40, slipMinAsIs: 3, slipMinToBe: 1, copiesPerSlip: 2, daysPerWeek: 6 })
const est = computed(() => {
  const searchH = (a.searchesPerDay * Math.max(0, a.searchMinAsIs - a.searchMinToBe) * a.daysPerWeek) / 60
  const slipH = (a.movementsPerDay * Math.max(0, a.slipMinAsIs - a.slipMinToBe) * a.daysPerWeek) / 60
  const sheets = a.movementsPerDay * a.copiesPerSlip * a.daysPerWeek
  return { searchH, slipH, total: searchH + slipH, sheets, sheetsYear: sheets * 52 }
})
const measuredLocate = computed(() => k.value.avgLocateSeconds)
</script>

<template>
  <PageHeader :title="t('impact.title')" :subtitle="t('impact.subtitle')">
    <RouterLink to="/lab" class="btn btn-primary"><FlaskConical class="size-4" /> {{ t('impact.runScenarios') }}</RouterLink>
  </PageHeader>

  <div class="mb-4 grid gap-2 text-[13px] sm:grid-cols-3">
    <div class="panel px-3 py-2.5"><b class="text-ink">{{ t('impact.cat.baseline') }}</b> — <span class="text-ink-2">{{ t('impact.cat.baselineText') }}</span></div>
    <div class="panel border-info/40 px-3 py-2.5"><b class="text-info">{{ t('impact.cat.simulation') }}</b> — <span class="text-ink-2">{{ t('impact.cat.simulationText') }}</span></div>
    <div class="panel border-green/40 px-3 py-2.5"><b class="text-green-700">{{ t('impact.cat.target') }}</b> — <span class="text-ink-2">{{ t('impact.cat.targetText') }}</span></div>
  </div>

  <section class="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
    <article v-for="kpi in KPIS" :key="kpi.key" class="panel flex flex-col">
      <div class="border-b border-line px-4 py-3">
        <h3 class="text-[14.5px] font-semibold">{{ t(`impact.kpi.${kpi.key}.name`) }}</h3>
        <p class="mt-0.5 text-[12px] text-ink-3">{{ t(`impact.kpi.${kpi.key}.def`) }}</p>
      </div>
      <dl class="grid flex-1 grid-cols-1 divide-y divide-line text-[13px]">
        <div class="flex items-center justify-between gap-2 px-4 py-2">
          <dt class="text-ink-2">{{ t('impact.cat.baseline') }}</dt>
          <dd class="text-end text-[12.5px] text-ink-3 italic">{{ t('impact.notMeasured') }}</dd>
        </div>
        <div class="flex items-center justify-between gap-2 bg-info-50/50 px-4 py-2">
          <dt class="text-info">{{ t('impact.cat.simulation') }}</dt>
          <dd class="flex items-center gap-2">
            <span class="num text-[20px] font-semibold text-ink">{{ kpi.key === 'paperMovements' ? '0' : fmt(k[kpi.key], kpi.unit) }}</span>
            <span v-if="delta(kpi.key) !== null && delta(kpi.key) !== 0" class="num inline-flex items-center gap-0.5 text-[11.5px] text-ink-2" :title="t('impact.deltaHint')">
              <component :is="(delta(kpi.key) ?? 0) > 0 ? TrendingUp : TrendingDown" class="size-3.5" />{{ (delta(kpi.key) ?? 0) > 0 ? '+' : '' }}{{ f.num(delta(kpi.key), 1) }}
            </span>
            <Minus v-else-if="delta(kpi.key) === 0" class="size-3.5 text-ink-3" :title="t('impact.deltaHint')" />
          </dd>
        </div>
        <div class="flex items-center justify-between gap-2 px-4 py-2">
          <dt class="flex items-center gap-1 text-green-700"><Target class="size-3.5" />{{ t('impact.cat.target') }}</dt>
          <dd class="text-end font-medium">{{ t(`impact.kpi.${kpi.key}.target`) }}</dd>
        </div>
      </dl>
      <p v-if="kpi.key === 'paperMovements'" class="border-t border-line px-4 py-2 text-[12px] text-ink-2">{{ t('impact.digitalCount', { n: k.digitalMovements }) }}</p>
      <p v-if="kpi.key === 'avgLocateSeconds' && k.avgLocateSeconds === null" class="border-t border-line px-4 py-2 text-[12px] text-ink-2">{{ t('impact.locateHint') }}</p>
      <p class="flex items-start gap-1.5 border-t border-line px-4 py-2 text-[12px] text-ink-3"><Ruler class="mt-0.5 size-3.5 shrink-0" />{{ t(`impact.kpi.${kpi.key}.how`) }}</p>
    </article>
  </section>
  <p class="mt-2 text-[12px] text-ink-3">{{ t('impact.deltaNote') }}</p>

  <section class="mt-6 grid gap-4 xl:grid-cols-3">
    <div class="panel">
      <div class="panel-head"><h3 class="panel-title flex items-center gap-2"><Cpu class="size-4 text-info" />{{ t('impact.technical') }}</h3></div>
      <dl class="divide-y divide-line text-[13.5px]">
        <div v-for="(v, key) in tech" :key="key" class="flex justify-between gap-3 px-4 py-2">
          <dt class="text-ink-2">{{ t(`impact.tech.${key}`) }}</dt>
          <dd class="num font-semibold">{{ key === 'eventsPerLot' ? f.num(v, 1) : f.num(v, 0) }}</dd>
        </div>
      </dl>
      <p class="border-t border-line px-4 py-2 text-[12px] text-ink-3">{{ t('impact.techNote') }}</p>
    </div>

    <div class="panel">
      <div class="panel-head"><h3 class="panel-title flex items-center gap-2"><Coins class="size-4 text-warn" />{{ t('impact.economic') }}</h3></div>
      <div class="panel-body space-y-3">
        <p class="rounded-sm bg-warn-50 px-3 py-2 text-[12.5px] text-warn">{{ t('impact.assumptionWarning') }}</p>
        <div class="grid grid-cols-2 gap-2 text-[12.5px]">
          <label v-for="key in (['searchesPerDay', 'searchMinAsIs', 'searchMinToBe', 'movementsPerDay', 'slipMinAsIs', 'slipMinToBe', 'daysPerWeek'] as const)" :key="key" class="block">
            <span class="mb-0.5 block text-ink-2">{{ t(`impact.a.${key}`) }}</span>
            <input v-model.number="a[key]" type="number" min="0" class="input num py-1.5" />
          </label>
        </div>
        <p v-if="measuredLocate !== null" class="text-[12px] text-ink-3">{{ t('impact.measuredLocate', { s: f.num(measuredLocate, 1) }) }}</p>
        <dl class="space-y-1 rounded-sm border border-line p-3 text-[13px]">
          <div class="flex justify-between"><dt>{{ t('impact.est.search') }}</dt><dd class="num font-semibold">{{ f.num(est.searchH, 1) }} h</dd></div>
          <div class="flex justify-between"><dt>{{ t('impact.est.slips') }}</dt><dd class="num font-semibold">{{ f.num(est.slipH, 1) }} h</dd></div>
          <div class="flex justify-between border-t border-line pt-1"><dt class="font-medium">{{ t('impact.est.total') }}</dt><dd class="num font-semibold text-forest">{{ f.num(est.total, 1) }} h</dd></div>
        </dl>
        <p class="text-[12px] text-ink-3">{{ t('impact.econNote') }}</p>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3 class="panel-title flex items-center gap-2"><Leaf class="size-4 text-green" />{{ t('impact.environmental') }}</h3></div>
      <div class="panel-body space-y-3 text-[13.5px]">
        <div>
          <div class="text-ink-2">{{ t('impact.env.slipsAvoided') }}</div>
          <div class="num text-[26px] font-semibold">{{ f.num(k.digitalMovements, 0) }}</div>
          <div class="mt-1 flex flex-wrap gap-1.5 text-[12px]">
            <span v-for="(n, s) in slips" :key="s" class="chip bg-canvas text-ink-2">{{ t(`impact.slip.${s}`) }}: <b class="num">{{ n }}</b></span>
          </div>
          <p class="mt-1 text-[12px] text-ink-3">{{ t('impact.env.slipsNote') }}</p>
        </div>
        <div class="border-t border-line pt-3">
          <label class="text-[12.5px] text-ink-2" for="cp">{{ t('impact.a.copiesPerSlip') }}</label>
          <input id="cp" v-model.number="a.copiesPerSlip" type="number" min="0" class="input num mt-0.5 w-24 py-1.5" />
          <p class="mt-2">{{ t('impact.env.sheets', { n: f.num(est.sheets, 0), y: f.num(est.sheetsYear, 0) }) }}</p>
          <p class="text-[12px] text-ink-3">{{ t('impact.env.sheetsNote') }}</p>
        </div>
        <div class="border-t border-line pt-3">
          <div class="font-medium">{{ t('impact.env.handling') }}</div>
          <p class="text-ink-2">{{ t('impact.env.handlingText', { picks: tech.picks, overrides: tech.fifoOverrides }) }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
