<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { ArrowRight } from 'lucide-vue-next'
import type { WarehouseEvent } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/composables/useFormat'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { EVENT_ICON, EVENT_TONE } from './eventIcons'

const props = defineProps<{ events: WarehouseEvent[]; focusLot?: string; compact?: boolean }>()
const { t } = useI18n()
const wh = useWarehouseStore()
const f = useFormat()
const EXTERNAL_PLACES = ['SUPPLIER', 'PRODUCTION-LINE', 'CUSTOMER', 'DISPOSAL', 'PCK']
const place = (v: string | null) => (!v ? '—' : EXTERNAL_PLACES.includes(v) ? t(`place.${v}`) : v)
const unitOf = (e: WarehouseEvent) => wh.product(e.productId)?.unit
const showValues = (e: WarehouseEvent) => ['QC_DECISION', 'EXPIRY_FLAG', 'ADJUSTMENT', 'CYCLE_COUNT', 'FIFO_OVERRIDE'].includes(e.type)
void props
</script>

<template>
  <ol class="relative">
    <li v-for="(e, i) in events" :key="e.id" class="relative flex gap-3 pb-5 last:pb-0">
      <span v-if="i < events.length - 1" class="absolute start-[15px] top-8 bottom-0 w-px bg-line-strong" aria-hidden="true" />
      <span class="relative z-[1] flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-white" :class="EVENT_TONE[e.type]">
        <component :is="EVENT_ICON[e.type]" class="size-4" />
      </span>
      <div class="min-w-0 flex-1 pt-0.5">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span class="text-[14px] font-semibold">{{ t(`event.${e.type}`) }}</span>
          <StatusBadge kind="event" :value="e.status" />
          <span v-if="e.lotId && e.lotId !== focusLot" class="code chip bg-canvas text-ink-2">{{ e.lotId }}</span>
          <span class="code ms-auto text-[12px] text-ink-3">{{ f.dateTime(e.ts) }}</span>
        </div>
        <div class="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-ink-2">
          <span class="code">{{ place(e.from) }}</span>
          <ArrowRight class="size-3.5 text-ink-3 rtl:rotate-180" />
          <span class="code">{{ place(e.to) }}</span>
          <template v-if="e.quantity !== null && e.type !== 'ERP_EXPORT'"><span class="text-ink-3">·</span><span class="num">{{ f.qty(e.quantity, unitOf(e)) }}</span></template>
          <span class="text-ink-3">·</span><span>{{ t('common.by') }} <span class="code">{{ e.operatorId }}</span></span>
        </div>
        <div v-if="!compact && (showValues(e) || e.reason || e.reference)" class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[12.5px] text-ink-3">
          <span v-if="showValues(e) && (e.previousValue || e.newValue)"><span class="code">{{ e.previousValue ?? '—' }}</span> → <span class="code text-ink-2">{{ e.newValue }}</span></span>
          <span v-if="e.reason">{{ f.text(e.reason) }}</span>
          <span v-if="e.reference" class="code">{{ e.reference }}</span>
        </div>
      </div>
    </li>
  </ol>
</template>
