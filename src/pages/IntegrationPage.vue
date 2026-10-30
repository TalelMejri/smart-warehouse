<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Network, Download, Unplug, Database, Factory, Warehouse, FileJson } from 'lucide-vue-next'
import type { EventType } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import { MOVEMENT_TYPES } from '@/rules/kpi'
import PageHeader from '@/components/ui/PageHeader.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const ui = useUiStore()
const ops = useOps()
const f = useFormat()

const MAP: Partial<Record<EventType, string>> = {
  RECEIPT: 'receipt', PUTAWAY: 'transfer', TRANSFER: 'transfer', PRODUCTION_PICK: 'issueWo', PRODUCTION_SUPPLY: 'issueWo',
  DISPATCH: 'shipment', RETURN_TO_SUPPLIER: 'returnSupplier', SCRAP: 'unplannedIssue', ADJUSTMENT: 'adjustment',
}
const queue = computed(() => wh.events.filter((e) => MOVEMENT_TYPES.includes(e.type) && e.status === 'COMPLETED' && !e.exportedAt))
const exported = computed(() => wh.events.filter((e) => e.exportedAt).length)
const exportsLog = computed(() => wh.events.filter((e) => e.type === 'ERP_EXPORT').slice(-5).reverse())

function exportBatch(format: 'csv' | 'json') {
  const batch = queue.value.map((e) => ({
    event_id: e.id, timestamp: e.ts, transaction_category: MAP[e.type] ?? 'other', item: e.productId, lot: e.lotId,
    quantity: e.quantity, unit: wh.product(e.productId)?.unit ?? '', from_location: e.from, to_location: e.to, reference: e.reference, operator: e.operatorId,
  }))
  if (!batch.length) return
  let blob: Blob
  if (format === 'json') blob = new Blob([JSON.stringify({ source: 'smart-warehouse-prototype', connected: false, generated_at: new Date().toISOString(), transactions: batch }, null, 2)], { type: 'application/json' })
  else {
    const head = Object.keys(batch[0])
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    blob = new Blob([[head.join(','), ...batch.map((r) => head.map((h) => esc(r[h as keyof typeof r])).join(','))].join('\n')], { type: 'text/csv' })
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `erp-outbound-${wh.today}.${format}`
  a.click()
  URL.revokeObjectURL(a.href)
  ops.report(wh.markExported(batch.map((b) => b.event_id), ui.operatorId))
}
</script>

<template>
  <PageHeader :title="t('integration.title')" :subtitle="t('integration.subtitle')" />

  <div class="mb-4 flex items-start gap-3 rounded-md border-2 border-warn-500 bg-warn-50 px-4 py-3">
    <Unplug class="mt-0.5 size-5 shrink-0 text-warn" />
    <div>
      <div class="font-semibold text-warn">{{ t('integration.bannerTitle') }}</div>
      <p class="text-[13.5px] text-ink-2">{{ t('integration.bannerText') }}</p>
    </div>
  </div>

  <!-- architecture -->
  <section class="panel mb-4 p-4">
    <h3 class="panel-title mb-3">{{ t('integration.archTitle') }}</h3>
    <div class="grid items-center gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
      <div class="rounded-md border-2 border-forest bg-green-50 p-3">
        <div class="flex items-center gap-2 font-semibold text-forest"><Warehouse class="size-4" /> Smart Warehouse</div>
        <p class="mt-1 text-[12.5px] text-ink-2">{{ t('integration.archApp') }}</p>
      </div>
      <div class="text-center text-[12px] text-ink-3 max-lg:rotate-90">→</div>
      <div class="rounded-md border-2 border-info bg-info-50 p-3">
        <div class="flex items-center gap-2 font-semibold text-info"><Network class="size-4" /> {{ t('integration.bridge') }}</div>
        <p class="mt-1 text-[12.5px] text-ink-2">{{ t('integration.archBridge') }}</p>
      </div>
      <div class="text-center text-[12px] text-ink-3 max-lg:rotate-90">⇢</div>
      <div class="space-y-2">
        <div class="rounded-md border-2 border-dashed border-line-strong p-3">
          <div class="flex items-center gap-2 font-semibold text-ink-2"><Database class="size-4" /> QAD ERP</div>
          <p class="mt-0.5 text-[12px] text-ink-3">{{ t('integration.archErp') }}</p>
        </div>
        <div class="rounded-md border-2 border-dashed border-line-strong p-3">
          <div class="flex items-center gap-2 font-semibold text-ink-2"><Factory class="size-4" /> GPAO</div>
          <p class="mt-0.5 text-[12px] text-ink-3">{{ t('integration.archGpao') }}</p>
        </div>
      </div>
    </div>
    <p class="mt-3 text-[12.5px] text-ink-3">{{ t('integration.archNote') }}</p>
  </section>

  <div class="grid gap-4 xl:grid-cols-[1fr_380px]">
    <section class="panel">
      <div class="panel-head">
        <h3 class="panel-title">{{ t('integration.queue') }} <span class="num text-ink-3">({{ queue.length }})</span></h3>
        <div class="flex gap-2">
          <button class="btn btn-secondary btn-sm" :disabled="!queue.length" @click="exportBatch('json')"><FileJson class="size-4" /> JSON</button>
          <button class="btn btn-primary btn-sm" :disabled="!queue.length" @click="exportBatch('csv')"><Download class="size-4" /> CSV</button>
        </div>
      </div>
      <div class="max-h-[440px] overflow-auto">
        <table class="table min-w-[640px] text-[13px]">
          <thead><tr><th>{{ t('audit.eventId') }}</th><th>{{ t('integration.category') }}</th><th>{{ t('field.productId') }}</th><th>{{ t('field.lot') }}</th><th class="text-end">{{ t('field.quantity') }}</th><th>{{ t('field.reference') }}</th></tr></thead>
          <tbody>
            <tr v-for="e in queue" :key="e.id">
              <td class="code text-[12px]">{{ e.id }}</td>
              <td>{{ t(`integration.tx.${MAP[e.type] ?? 'other'}`) }}</td>
              <td class="code text-[12px]">{{ e.productId }}</td>
              <td class="code text-[12px]">{{ e.lotId }}</td>
              <td class="num text-end">{{ f.num(e.quantity, 2) }}</td>
              <td class="code text-[12px]">{{ e.reference ?? '—' }}</td>
            </tr>
            <tr v-if="!queue.length"><td colspan="6" class="py-6 text-center text-ink-3">{{ t('integration.empty') }}</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="space-y-4">
      <div class="panel">
        <div class="panel-head"><h3 class="panel-title">{{ t('integration.mapping') }}</h3></div>
        <ul class="divide-y divide-line text-[13px]">
          <li v-for="(cat, ev) in MAP" :key="ev" class="flex justify-between gap-3 px-4 py-2">
            <span>{{ t(`event.${ev}`) }}</span><span class="text-end text-ink-2">{{ t(`integration.tx.${cat}`) }}</span>
          </li>
        </ul>
        <p class="border-t border-line px-4 py-2 text-[12px] text-ink-3">{{ t('integration.mappingNote') }}</p>
      </div>
      <div class="panel p-4 text-[13px]">
        <div class="font-medium">{{ t('integration.exportedCount', { n: exported }) }}</div>
        <ul class="mt-2 space-y-1 text-[12.5px] text-ink-2">
          <li v-for="e in exportsLog" :key="e.id" class="code">{{ f.dateTime(e.ts) }} · {{ e.operatorId }} · {{ e.quantity }}</li>
        </ul>
      </div>
    </section>
  </div>
</template>
