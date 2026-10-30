<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Download, FilterX, ChevronLeft, ChevronRight, ScrollText } from 'lucide-vue-next'
import type { EventType } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/composables/useFormat'
import { OPERATORS } from '@/data/layout'
import { dateOf } from '@/utils/date'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import { EVENT_ICON } from '@/components/trace/eventIcons'

const { t } = useI18n()
const wh = useWarehouseStore()
const f = useFormat()
const route = useRoute()
const TYPES = Object.keys(EVENT_ICON) as EventType[]
const filters = reactive({
  product: '', lot: typeof route.query.lot === 'string' ? route.query.lot : '', type: '' as EventType | '', from: '', to: '', operator: '', status: '',
})
const page = ref(1)
const PER = 25

const rows = computed(() => {
  const lot = filters.lot.trim().toUpperCase()
  return [...wh.events]
    .reverse()
    .filter((e) => {
      if (filters.product && e.productId !== filters.product) return false
      if (lot && !(e.lotId === lot || e.lotId?.startsWith(lot + '.'))) return false
      if (filters.type && e.type !== filters.type) return false
      if (filters.operator && e.operatorId !== filters.operator) return false
      if (filters.status && e.status !== filters.status) return false
      const d = dateOf(e.ts)
      if (filters.from && d < filters.from) return false
      if (filters.to && d > filters.to) return false
      return true
    })
})
const pages = computed(() => Math.max(1, Math.ceil(rows.value.length / PER)))
const visible = computed(() => rows.value.slice((page.value - 1) * PER, page.value * PER))
watch(filters, () => (page.value = 1))

function clear() {
  Object.assign(filters, { product: '', lot: '', type: '', from: '', to: '', operator: '', status: '' })
}
function exportCsv() {
  const head = ['event_id', 'timestamp', 'operator', 'action', 'product_id', 'lot_id', 'from', 'to', 'quantity', 'previous_value', 'new_value', 'reason', 'reference', 'status']
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines = rows.value.map((e) => [e.id, e.ts, e.operatorId, e.type, e.productId, e.lotId, e.from, e.to, e.quantity, e.previousValue, e.newValue, f.text(e.reason), e.reference, e.status].map(esc).join(','))
  const blob = new Blob(['﻿' + [head.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `smart-warehouse-audit-${wh.today}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}
</script>

<template>
  <PageHeader :title="t('audit.title')" :subtitle="t('audit.subtitle')">
    <button class="btn btn-secondary" :disabled="!rows.length" @click="exportCsv"><Download class="size-4" /> {{ t('audit.export') }}</button>
  </PageHeader>

  <div class="panel mb-3 grid gap-2 p-3 sm:grid-cols-3 lg:grid-cols-7">
    <select v-model="filters.product" class="input" :aria-label="t('field.product')">
      <option value="">{{ t('audit.allProducts') }}</option>
      <option v-for="p in wh.products" :key="p.id" :value="p.id">{{ p.id }}</option>
    </select>
    <input v-model="filters.lot" class="input code uppercase" :placeholder="t('field.lot')" :aria-label="t('field.lot')" />
    <select v-model="filters.type" class="input" :aria-label="t('audit.type')">
      <option value="">{{ t('audit.allTypes') }}</option>
      <option v-for="ty in TYPES" :key="ty" :value="ty">{{ t(`event.${ty}`) }}</option>
    </select>
    <select v-model="filters.operator" class="input" :aria-label="t('common.operator')">
      <option value="">{{ t('audit.allOperators') }}</option>
      <option v-for="o in OPERATORS" :key="o.id" :value="o.id">{{ o.id }}</option>
    </select>
    <input v-model="filters.from" type="date" class="input code" :aria-label="t('audit.from')" :title="t('audit.from')" />
    <input v-model="filters.to" type="date" class="input code" :aria-label="t('audit.to')" :title="t('audit.to')" />
    <div class="flex gap-2">
      <select v-model="filters.status" class="input" :aria-label="t('field.status')">
        <option value="">{{ t('common.all') }}</option>
        <option v-for="s in ['COMPLETED', 'WARNING', 'BLOCKED']" :key="s" :value="s">{{ t(`status.${s}`) }}</option>
      </select>
      <button class="btn btn-ghost px-2" :title="t('common.clear')" :aria-label="t('common.clear')" @click="clear"><FilterX class="size-4" /></button>
    </div>
  </div>
  <p class="mb-2 flex items-center gap-2 text-[13px] text-ink-2"><ScrollText class="size-4 text-green" />{{ t('audit.count', { n: rows.length, total: wh.events.length }) }} — {{ t('audit.why') }}</p>

  <div class="panel overflow-x-auto">
    <table class="table min-w-[1180px] text-[13px]">
      <thead>
        <tr>
          <th>{{ t('audit.eventId') }}</th><th>{{ t('audit.timestamp') }}</th><th>{{ t('common.operator') }}</th><th>{{ t('audit.action') }}</th>
          <th>{{ t('field.productId') }}</th><th>{{ t('field.lot') }}</th><th>{{ t('audit.fromTo') }}</th><th class="text-end">{{ t('field.quantity') }}</th>
          <th>{{ t('audit.change') }}</th><th>{{ t('field.reason') }}</th><th>{{ t('field.status') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="e in visible" :key="e.id">
          <td class="code text-[12px] text-ink-2">{{ e.id }}</td>
          <td class="code text-[12px] whitespace-nowrap">{{ f.dateTime(e.ts) }}</td>
          <td class="code text-[12px]">{{ e.operatorId }}</td>
          <td class="whitespace-nowrap"><component :is="EVENT_ICON[e.type]" class="me-1.5 inline size-3.5 text-ink-3" />{{ t(`event.${e.type}`) }}</td>
          <td><RouterLink v-if="e.productId" :to="`/products/${e.productId}`" class="code link text-[12px]">{{ e.productId }}</RouterLink></td>
          <td><RouterLink v-if="e.lotId" :to="`/lots/${e.lotId}`" class="code link text-[12px]">{{ e.lotId }}</RouterLink></td>
          <td class="code text-[12px] whitespace-nowrap text-ink-2">{{ e.from ?? '—' }} → {{ e.to ?? '—' }}</td>
          <td class="num text-end">{{ e.quantity !== null && e.type !== 'ERP_EXPORT' ? f.num(e.quantity, 2) : '' }}</td>
          <td class="code text-[12px]">{{ e.previousValue || e.newValue ? `${e.previousValue ?? '—'} → ${e.newValue ?? '—'}` : '' }}</td>
          <td class="max-w-56 truncate text-[12.5px] text-ink-2" :title="f.text(e.reason)">{{ f.text(e.reason) }}<span v-if="e.reference" class="code ms-1 text-ink-3">{{ e.reference }}</span></td>
          <td><StatusBadge kind="event" :value="e.status" /></td>
        </tr>
      </tbody>
    </table>
    <EmptyState v-if="!rows.length" :title="t('common.noResults')" />
    <div v-if="pages > 1" class="flex items-center justify-end gap-2 border-t border-line px-3 py-2 text-[13px]">
      <button class="btn btn-ghost btn-sm" :disabled="page === 1" :aria-label="t('common.previous')" @click="page--"><ChevronLeft class="size-4 rtl:rotate-180" /></button>
      <span class="num">{{ page }} / {{ pages }}</span>
      <button class="btn btn-ghost btn-sm" :disabled="page === pages" :aria-label="t('common.next')" @click="page++"><ChevronRight class="size-4 rtl:rotate-180" /></button>
    </div>
  </div>
</template>
