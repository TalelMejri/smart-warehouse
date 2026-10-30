<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Boxes, Package, Weight, ShieldAlert, Hourglass, OctagonX, Siren, Warehouse, Map as MapIcon, ArrowRight } from 'lucide-vue-next'
import type { Category, QcStatus } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/composables/useFormat'
import { expiryState } from '@/rules/stock'
import { MOVEMENT_TYPES } from '@/rules/kpi'
import { addDays, dateOf } from '@/utils/date'
import { CATEGORICAL, STATUS_COLOR, NEUTRAL } from '@/components/charts/setup'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import AppChart from '@/components/charts/AppChart.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { EVENT_ICON } from '@/components/trace/eventIcons'

const { t } = useI18n()
const wh = useWarehouseStore()
const f = useFormat()

const inStock = computed(() => wh.onHand)
const qtyByUnit = computed(() => {
  const m: Record<string, number> = {}
  for (const l of inStock.value) {
    const u = wh.product(l.productId)?.unit ?? '?'
    m[u] = (m[u] ?? 0) + l.quantity
  }
  return Object.entries(m)
})
const pendingQc = computed(() => inStock.value.filter((l) => l.qcStatus === 'PENDING_QC').length)
const expiring = computed(() => inStock.value.filter((l) => ['WARNING', 'CRITICAL'].includes(expiryState(l, wh.today, wh.settings)) && l.qcStatus !== 'EXPIRED').length)
const expired = computed(() => inStock.value.filter((l) => l.qcStatus === 'EXPIRED' || expiryState(l, wh.today, wh.settings) === 'EXPIRED').length)
const critical = computed(() => wh.openAlerts.filter((a) => a.severity === 'CRITICAL').length)

const CATS: Category[] = ['RAW_MATERIAL', 'PACKAGING', 'SEMI_FINISHED', 'FINISHED']
const byCategory = computed(() => CATS.map((c) => inStock.value.filter((l) => wh.product(l.productId)?.category === c).length))

const zones = computed(() => wh.occupancy.zones)

const days = computed(() => Array.from({ length: 14 }, (_, i) => addDays(wh.today, i - 13)))
const daily = computed(() => {
  const m: Record<string, number> = {}
  for (const e of wh.events) if (MOVEMENT_TYPES.includes(e.type) && e.status === 'COMPLETED') m[dateOf(e.ts)] = (m[dateOf(e.ts)] ?? 0) + 1
  return days.value.map((d) => m[d] ?? 0)
})

const QCS: QcStatus[] = ['APPROVED', 'PENDING_QC', 'REJECTED', 'EXPIRED']
const byQc = computed(() => QCS.map((q) => inStock.value.filter((l) => l.qcStatus === q).length))

const EXP = ['NONE', 'OK', 'WARNING', 'CRITICAL', 'EXPIRED'] as const
const byExpiry = computed(() => EXP.map((x) => inStock.value.filter((l) => (l.qcStatus === 'EXPIRED' ? 'EXPIRED' : expiryState(l, wh.today, wh.settings)) === x).length))

const recent = computed(() => [...wh.events].filter((e) => MOVEMENT_TYPES.includes(e.type) || e.type === 'BLOCKED' || e.type === 'QC_DECISION').slice(-8).reverse())
const topAlerts = computed(() => [...wh.openAlerts].sort((a, b) => (a.severity === b.severity ? b.createdAt.localeCompare(a.createdAt) : a.severity === 'CRITICAL' ? -1 : b.severity === 'CRITICAL' ? 1 : a.severity === 'WARNING' ? -1 : 1)).slice(0, 6))
</script>

<template>
  <PageHeader :title="t('overview.title')" :subtitle="t('overview.subtitle', { date: wh.today })">
    <RouterLink to="/map" class="btn btn-primary"><MapIcon class="size-4" /> {{ t('overview.openMap') }}</RouterLink>
  </PageHeader>

  <p class="mb-4 flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
    <span class="demo-badge">{{ t('common.demoData') }}</span>{{ t('overview.dataNote') }}
  </p>

  <section class="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
    <StatCard :icon="Boxes" :label="t('overview.kpi.products')" :value="wh.products.length" to="/products" />
    <StatCard :icon="Package" :label="t('overview.kpi.lots')" :value="inStock.length" :hint="t('overview.kpi.lotsHint', { n: wh.lots.length })" to="/inventory" />
    <div class="panel col-span-2 flex flex-col gap-1 px-4 py-3.5">
      <div class="flex items-center gap-2 text-[13px] text-ink-2"><Weight class="size-4 text-green" />{{ t('overview.kpi.quantity') }}</div>
      <div class="flex flex-wrap gap-x-4 gap-y-0.5">
        <span v-for="[u, v] in qtyByUnit" :key="u" class="num text-[20px] leading-8 font-semibold">{{ f.num(v, 0) }}<span class="ms-1 text-[13px] font-normal text-ink-2">{{ t(`unit.${u}`) }}</span></span>
      </div>
      <div class="text-[12px] text-ink-3">{{ t('overview.kpi.quantityHint') }}</div>
    </div>
    <StatCard :icon="ShieldAlert" :label="t('overview.kpi.pendingQc')" :value="pendingQc" tone="warn" to="/quality" />
    <StatCard :icon="Hourglass" :label="t('overview.kpi.expiring')" :value="expiring" tone="warn" :hint="t('overview.kpi.expiringHint', { n: wh.settings.expiryWarningDays })" to="/alerts" />
    <StatCard :icon="OctagonX" :label="t('overview.kpi.expired')" :value="expired" tone="crit" to="/alerts" />
    <StatCard :icon="Siren" :label="t('overview.kpi.critical')" :value="critical" tone="crit" :hint="t('overview.kpi.openAlerts', { n: wh.openAlerts.length })" to="/alerts" />
  </section>

  <section class="mt-4 grid gap-4 lg:grid-cols-3">
    <div class="panel lg:col-span-2">
      <div class="panel-head">
        <h3 class="panel-title">{{ t('overview.chart.zones') }}</h3>
        <span class="num text-[13px] text-ink-2"><Warehouse class="me-1 inline size-4" />{{ wh.occupancy.used }}/{{ wh.occupancy.total }} · {{ f.pct(wh.occupancy.pct, 0) }}</span>
      </div>
      <div class="panel-body">
        <AppChart
          type="bar"
          horizontal
          stacked
          :height="260"
          :summary="t('overview.chart.zones')"
          :labels="zones.map((z) => t(`zone.${z.code}`))"
          :datasets="[
            { label: t('map.occupied'), data: zones.map((z) => z.used), color: '#159568' },
            { label: t('map.available'), data: zones.map((z) => z.total - z.used), color: NEUTRAL },
          ]"
        />
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3 class="panel-title">{{ t('overview.chart.qc') }}</h3></div>
      <div class="panel-body">
        <AppChart type="doughnut" :height="260" :summary="t('overview.chart.qc')" :labels="QCS.map((q) => t(`qc.${q}`))" :datasets="[{ label: t('field.lots'), data: byQc, color: QCS.map((q) => STATUS_COLOR[q]) }]" />
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3 class="panel-title">{{ t('overview.chart.category') }}</h3></div>
      <div class="panel-body">
        <AppChart type="bar" :height="230" :summary="t('overview.chart.category')" :labels="CATS.map((c) => t(`category.${c}`))" :datasets="[{ label: t('field.lots'), data: byCategory, color: CATEGORICAL }]" />
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3 class="panel-title">{{ t('overview.chart.daily') }}</h3></div>
      <div class="panel-body">
        <AppChart type="bar" :height="230" :summary="t('overview.chart.daily')" :labels="days.map((d) => d.slice(5))" :datasets="[{ label: t('overview.chart.movements'), data: daily, color: '#3a74a8' }]" />
      </div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3 class="panel-title">{{ t('overview.chart.expiry') }}</h3></div>
      <div class="panel-body">
        <AppChart type="bar" :height="230" :summary="t('overview.chart.expiry')" :labels="EXP.map((x) => t(`expiry.${x}`))" :datasets="[{ label: t('field.lots'), data: byExpiry, color: EXP.map((x) => STATUS_COLOR[x === 'OK' ? 'OK' : x]) }]" />
      </div>
    </div>
  </section>

  <section class="mt-4 grid gap-4 lg:grid-cols-5">
    <div class="panel lg:col-span-3">
      <div class="panel-head">
        <h3 class="panel-title">{{ t('overview.recent') }}</h3>
        <RouterLink to="/audit" class="link inline-flex items-center gap-1 text-[13px]">{{ t('overview.allEvents') }} <ArrowRight class="size-3.5 rtl:rotate-180" /></RouterLink>
      </div>
      <ul class="divide-y divide-line">
        <li v-for="e in recent" :key="e.id" class="flex items-center gap-3 px-4 py-2.5">
          <component :is="EVENT_ICON[e.type]" class="size-4 shrink-0" :class="e.status === 'BLOCKED' ? 'text-crit' : 'text-ink-3'" />
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-2 text-[13.5px]">
              <span class="font-medium">{{ t(`event.${e.type}`) }}</span>
              <RouterLink v-if="e.lotId" :to="`/lots/${e.lotId}`" class="code link text-[12.5px]">{{ e.lotId }}</RouterLink>
              <StatusBadge v-if="e.status !== 'COMPLETED'" kind="event" :value="e.status" />
            </div>
            <div class="code truncate text-[12px] text-ink-3">{{ e.from ?? '—' }} → {{ e.to ?? '—' }} · {{ e.operatorId }}</div>
          </div>
          <span class="code shrink-0 text-[12px] text-ink-3">{{ f.dateTime(e.ts) }}</span>
        </li>
      </ul>
    </div>
    <div class="panel lg:col-span-2">
      <div class="panel-head">
        <h3 class="panel-title">{{ t('overview.alerts') }}</h3>
        <RouterLink to="/alerts" class="link inline-flex items-center gap-1 text-[13px]">{{ t('overview.allAlerts') }} <ArrowRight class="size-3.5 rtl:rotate-180" /></RouterLink>
      </div>
      <ul class="divide-y divide-line">
        <li v-for="a in topAlerts" :key="a.id" class="flex items-start gap-3 px-4 py-2.5">
          <StatusBadge kind="severity" :value="a.severity" />
          <div class="min-w-0 flex-1">
            <div class="text-[13.5px] font-medium">{{ t(`alertType.${a.type}`) }}</div>
            <div class="code text-[12px] text-ink-3">{{ a.lotId ?? a.productId }}</div>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>
