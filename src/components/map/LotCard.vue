<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Lot } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/composables/useFormat'
import { expiryState, daysToExpiry } from '@/rules/stock'
import StatusBadge from '@/components/ui/StatusBadge.vue'

const props = defineProps<{ lot: Lot; position?: number }>()
const { t } = useI18n()
const wh = useWarehouseStore()
const f = useFormat()
const p = computed(() => wh.product(props.lot.productId))
const exp = computed(() => expiryState(props.lot, wh.today, wh.settings))
const days = computed(() => daysToExpiry(props.lot, wh.today))
</script>

<template>
  <div class="rounded-sm border border-line bg-white p-3">
    <div class="flex items-start gap-2">
      <span v-if="position" class="code mt-0.5 rounded-xs bg-canvas px-1.5 py-0.5 text-[11px] text-ink-2">P{{ position }}</span>
      <div class="min-w-0 flex-1">
        <RouterLink :to="`/lots/${lot.id}`" class="code link text-[14px]">{{ lot.id }}</RouterLink>
        <div class="truncate text-[13.5px] font-medium">{{ p?.name }}</div>
        <div class="code text-[12px] text-ink-3">{{ lot.productId }}</div>
      </div>
      <StatusBadge kind="qc" :value="lot.qcStatus" />
    </div>
    <dl class="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12.5px]">
      <dt class="text-ink-3">{{ t('field.quantity') }}</dt>
      <dd class="num font-medium">{{ f.qty(lot.quantity, p) }}</dd>
      <dt class="text-ink-3">{{ t('field.received') }}</dt>
      <dd class="code">{{ f.date(lot.receivedAt) }}</dd>
      <dt class="text-ink-3">{{ t('field.expiry') }}</dt>
      <dd class="flex flex-wrap items-center gap-1">
        <span class="code">{{ f.date(lot.expiryDate) }}</span>
        <StatusBadge v-if="exp !== 'NONE' && exp !== 'OK'" kind="expiry" :value="exp" />
        <span v-if="days !== null && exp !== 'NONE'" class="text-[11.5px] text-ink-3">{{ days < 0 ? t('expiry.daysAgo', { n: -days }) : t('expiry.daysLeft', { n: days }) }}</span>
      </dd>
      <dt v-if="lot.stockStatus !== 'IN_STOCK'" class="text-ink-3">{{ t('field.stockStatus') }}</dt>
      <dd v-if="lot.stockStatus !== 'IN_STOCK'"><StatusBadge kind="stock" :value="lot.stockStatus" /></dd>
    </dl>
    <div v-if="$slots.default" class="mt-2.5 flex flex-wrap gap-1.5"><slot /></div>
  </div>
</template>
