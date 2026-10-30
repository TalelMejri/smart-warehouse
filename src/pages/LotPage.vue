<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Printer, Map as MapIcon, ShieldCheck, OctagonX, Info, Check, ScanLine } from 'lucide-vue-next'
import type { EventType } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useDemoStore } from '@/stores/demo'
import { useFormat } from '@/composables/useFormat'
import { lotUrl } from '@/services/qr'
import { blockReasons, daysToExpiry, expiryState } from '@/rules/stock'
import { zoneOfShelf } from '@/data/layout'
import PageHeader from '@/components/ui/PageHeader.vue'
import QrCode from '@/components/trace/QrCode.vue'
import EventTimeline from '@/components/trace/EventTimeline.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import WarehouseMap from '@/components/map/WarehouseMap.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const demo = useDemoStore()
const f = useFormat()
const route = useRoute()
const id = computed(() => String(route.params.id).toUpperCase())
const lot = computed(() => wh.lot(id.value))
const p = computed(() => wh.product(lot.value?.productId))
const history = computed(() => (lot.value ? wh.lotHistory(lot.value.id) : []))
const children = computed(() => (lot.value ? wh.childLots(lot.value.id) : []))
const mode = computed(() => (p.value?.category === 'FINISHED' ? 'DISPATCH' : 'PICK'))
const gate = computed(() => (lot.value ? blockReasons(lot.value, p.value, wh.today, mode.value) : []))
const exp = computed(() => (lot.value ? expiryState(lot.value, wh.today, wh.settings) : 'NONE'))
const days = computed(() => (lot.value ? daysToExpiry(lot.value, wh.today) : null))
const fromScan = computed(() => route.query.via === 'scan')

const STAGES: { type: EventType; key: string }[] = [
  { type: 'RECEIPT', key: 'receiving' },
  { type: 'INSPECTION', key: 'inspection' },
  { type: 'QC_DECISION', key: 'qc' },
  { type: 'PUTAWAY', key: 'storage' },
  { type: 'TRANSFER', key: 'transfer' },
  { type: 'PRODUCTION_PICK', key: 'picking' },
  { type: 'PRODUCTION_SUPPLY', key: 'supply' },
]
const stages = computed(() => {
  const list = mode.value === 'DISPATCH' ? [...STAGES.slice(0, 5), { type: 'DISPATCH' as EventType, key: 'dispatch' }] : STAGES
  return list.map((s) => ({ ...s, reached: history.value.some((e) => e.type === s.type && e.status !== 'BLOCKED') }))
})

onMounted(() => {
  if (lot.value) demo.signal('scanResolved')
})
</script>

<template>
  <template v-if="lot && p">
    <div v-if="fromScan" class="mb-4 flex items-start gap-2 rounded-md border border-info/30 bg-info-50 px-3 py-2.5 text-[13.5px] text-info">
      <ScanLine class="mt-0.5 size-4 shrink-0" />
      <span>{{ t('lot.scanNote') }}</span>
    </div>

    <PageHeader :title="`${lot.id} — ${p.name}`" :subtitle="t('lot.subtitle')">
      <RouterLink v-if="lot.shelfId" :to="`/map?focus=${lot.id}`" class="btn btn-secondary"><MapIcon class="size-4" /> {{ t('product.showOnMap') }}</RouterLink>
      <RouterLink :to="{ path: '/labels', query: { lot: lot.id } }" class="btn btn-secondary"><Printer class="size-4" /> {{ t('labels.print') }}</RouterLink>
      <RouterLink v-if="lot.qcStatus === 'PENDING_QC'" :to="{ path: '/quality', query: { lot: lot.id } }" class="btn btn-primary"><ShieldCheck class="size-4" /> {{ t('quality.decide') }}</RouterLink>
    </PageHeader>

    <!-- stage progress -->
    <ol class="panel mb-4 flex overflow-x-auto p-1">
      <li v-for="(s, i) in stages" :key="s.key" class="flex min-w-[118px] flex-1 items-center gap-2 px-3 py-2.5" :class="i > 0 && 'border-s border-line'">
        <span class="flex size-6 shrink-0 items-center justify-center rounded-full text-[12px]" :class="s.reached ? 'bg-green text-white' : 'border border-line-strong text-ink-3'">
          <Check v-if="s.reached" class="size-3.5" /><span v-else class="code">{{ i + 1 }}</span>
        </span>
        <span class="text-[13px] leading-tight" :class="s.reached ? 'font-medium text-ink' : 'text-ink-3'">{{ t(`stage.${s.key}`) }}</span>
      </li>
    </ol>

    <div class="grid gap-4 xl:grid-cols-[1fr_340px]">
      <div class="space-y-4">
        <section class="panel">
          <div class="panel-head">
            <h3 class="panel-title">{{ t('lot.identity') }}</h3>
            <div class="flex flex-wrap gap-1.5"><StatusBadge kind="qc" :value="lot.qcStatus" size="md" /><StatusBadge kind="stock" :value="lot.stockStatus" size="md" /></div>
          </div>
          <dl class="grid grid-cols-2 gap-x-6 gap-y-3 p-4 text-sm md:grid-cols-3">
            <div><dt class="text-[12px] text-ink-3">{{ t('field.productId') }}</dt><dd><RouterLink :to="`/products/${p.id}`" class="code link">{{ p.id }}</RouterLink></dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.productName') }}</dt><dd class="font-medium">{{ p.name }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.category') }}</dt><dd>{{ t(`category.${p.category}`) }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.lotNumber') }}</dt><dd class="code font-semibold">{{ lot.lotNumber }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.supplier') }}</dt><dd>{{ lot.supplier === 'In-house production' ? t('common.inHouse') : lot.supplier }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.reference') }}</dt><dd class="code">{{ lot.reference ?? '—' }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.received') }}</dt><dd class="code">{{ f.dateTime(lot.receivedAt) }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.manufactured') }}</dt><dd class="code">{{ f.date(lot.manufacturedAt) }}</dd></div>
            <div>
              <dt class="text-[12px] text-ink-3">{{ t('field.expiry') }}</dt>
              <dd class="flex flex-wrap items-center gap-1.5">
                <span class="code">{{ f.date(lot.expiryDate) }}</span>
                <StatusBadge v-if="exp !== 'NONE'" kind="expiry" :value="exp" />
                <span v-if="days !== null" class="text-[12px] text-ink-3">{{ days < 0 ? t('expiry.daysAgo', { n: -days }) : t('expiry.daysLeft', { n: days }) }}</span>
              </dd>
            </div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.quantity') }}</dt><dd class="num text-[16px] font-semibold">{{ f.qty(lot.quantity, p) }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.initialQuantity') }}</dt><dd class="num">{{ f.qty(lot.initialQuantity, p) }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.unit') }}</dt><dd>{{ t(`unit.${p.unit}`) }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.zone') }}</dt><dd>{{ zoneOfShelf(lot.shelfId) ? t(`zone.${zoneOfShelf(lot.shelfId)}`) : '—' }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.shelfPosition') }}</dt><dd class="code font-semibold" :class="!lot.shelfId && lot.stockStatus === 'IN_STOCK' && 'text-warn'">{{ wh.location(lot) ?? (lot.stockStatus === 'IN_STOCK' ? t('common.noLocation') : '—') }}</dd></div>
            <div><dt class="text-[12px] text-ink-3">{{ t('field.qcDecision') }}</dt><dd class="code text-[13px]">{{ lot.qcBy ? `${lot.qcBy} · ${f.dateTime(lot.qcAt)}` : '—' }}</dd></div>
            <div v-if="lot.parentLotId"><dt class="text-[12px] text-ink-3">{{ t('field.parentLot') }}</dt><dd><RouterLink :to="`/lots/${lot.parentLotId}`" class="code link">{{ lot.parentLotId }}</RouterLink></dd></div>
            <div v-if="children.length" class="col-span-2"><dt class="text-[12px] text-ink-3">{{ t('field.subLots') }}</dt><dd class="flex flex-wrap gap-2"><RouterLink v-for="c in children" :key="c.id" :to="`/lots/${c.id}`" class="code link">{{ c.id }}</RouterLink></dd></div>
          </dl>
          <p v-if="lot.note" class="mx-4 mb-4 rounded-sm bg-warn-50 px-3 py-2 text-[13px] text-warn">{{ f.text(lot.note) }}</p>
        </section>

        <section class="panel">
          <div class="panel-head">
            <h3 class="panel-title">{{ t('lot.history') }}</h3>
            <span class="num text-[12.5px] text-ink-3">{{ t('lot.eventsCount', { n: history.length }) }}</span>
          </div>
          <div class="panel-body"><EventTimeline :events="history" :focus-lot="lot.id" /></div>
        </section>
      </div>

      <div class="space-y-4">
        <section class="panel flex flex-col items-center gap-2 p-4 text-center">
          <QrCode :value="lotUrl(lot.id, wh.settings.qrBaseUrl)" :size="176" :label="lot.id" />
          <p class="text-[12px] text-ink-3">{{ t('lot.qrNote') }}</p>
        </section>

        <section class="panel overflow-hidden">
          <div class="flex items-center gap-2 px-4 py-3 text-white" :class="gate.length ? 'bg-crit' : 'bg-green'">
            <component :is="gate.length ? OctagonX : ShieldCheck" class="size-5" />
            <span class="font-semibold">{{ gate.length ? t('lot.gateBlocked', { mode: t(`lot.mode.${mode}`) }) : t('lot.gateOpen', { mode: t(`lot.mode.${mode}`) }) }}</span>
          </div>
          <ul v-if="gate.length" class="space-y-1 px-4 py-3 text-[13px]">
            <li v-for="r in gate" :key="r" class="flex items-start gap-2"><span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-crit" />{{ t(`block.${r}`) }}</li>
          </ul>
          <p v-else class="px-4 py-3 text-[13px] text-ink-2">{{ t('lot.gateOpenText') }}</p>
          <p class="flex items-start gap-2 border-t border-line px-4 py-2.5 text-[12px] text-ink-3"><Info class="mt-0.5 size-3.5 shrink-0" />{{ t('lot.gateNote') }}</p>
        </section>

        <section v-if="lot.shelfId" class="panel p-2">
          <WarehouseMap compact :only-zone="zoneOfShelf(lot.shelfId)" :highlight="[`${lot.shelfId}#${lot.position}`, lot.shelfId]" :selected-shelf="lot.shelfId" @shelf="() => $router.push(`/map?focus=${lot!.id}`)" @zone="() => $router.push(`/map?focus=${lot!.id}`)" />
        </section>
      </div>
    </div>
  </template>
  <EmptyState v-else :title="t('lot.notFound', { id })" :text="t('lot.notFoundText')">
    <RouterLink to="/scan" class="btn btn-primary">{{ t('nav.scan') }}</RouterLink>
  </EmptyState>
</template>
