<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FifoPlan } from '@/rules/stock'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/composables/useFormat'

/** FIFO picking sequence: oldest eligible lot first, blocked lots listed with their reasons. */
const props = defineProps<{ plan: FifoPlan; selectable?: boolean; selected?: string | null; showAllocation?: boolean }>()
const emit = defineEmits<{ select: [lotId: string] }>()
const { t } = useI18n()
const wh = useWarehouseStore()
const f = useFormat()
const unit = computed(() => wh.product(props.plan.lines[0]?.lot.productId)?.unit)
</script>

<template>
  <div class="overflow-x-auto">
    <table class="table min-w-[640px]">
      <thead>
        <tr>
          <th class="w-14">{{ t('fifo.rank') }}</th>
          <th>{{ t('field.lot') }}</th>
          <th>{{ t('field.received') }}</th>
          <th>{{ t('field.expiry') }}</th>
          <th class="text-end">{{ t('field.quantity') }}</th>
          <th>{{ t('fifo.eligibility') }}</th>
          <th v-if="showAllocation" class="text-end">{{ t('fifo.allocate') }}</th>
          <th v-if="selectable" />
        </tr>
      </thead>
      <tbody>
        <tr v-for="line in plan.lines" :key="line.lot.id" :class="[!line.eligible && 'bg-canvas/50 text-ink-3', selected === line.lot.id && 'outline-2 -outline-offset-2 outline-forest']">
          <td>
            <span v-if="line.rank" class="code inline-flex size-6 items-center justify-center rounded-full text-[12px] font-semibold" :class="line.rank === 1 ? 'bg-green text-white' : 'bg-green-50 text-forest'">{{ line.rank }}</span>
            <span v-else class="text-ink-3">—</span>
          </td>
          <td>
            <RouterLink :to="`/lots/${line.lot.id}`" class="code link">{{ line.lot.id }}</RouterLink>
            <span v-if="line.lot.id === plan.oldestLotId" class="chip ms-1.5 bg-green-100 text-green-700">{{ t('fifo.oldest') }}</span>
            <span v-else-if="line.lot.id === plan.newestLotId && plan.eligibleOrder.length > 1" class="chip ms-1.5 bg-canvas text-ink-2">{{ t('fifo.newest') }}</span>
            <div class="code text-[11.5px] text-ink-3">{{ wh.location(line.lot) ?? t('common.noLocation') }}</div>
          </td>
          <td class="code text-[13px]">{{ f.date(line.lot.receivedAt) }}</td>
          <td class="code text-[13px]">{{ f.date(line.lot.expiryDate) }}</td>
          <td class="num text-end">{{ f.qty(line.lot.quantity, unit) }}</td>
          <td>
            <span v-if="line.eligible" class="chip bg-green-50 text-green-700">{{ t('fifo.eligible') }}</span>
            <span v-for="r in line.reasons" v-else :key="r" class="chip me-1 mb-0.5 bg-crit-50 text-crit">{{ t(`block.${r}`) }}</span>
          </td>
          <td v-if="showAllocation" class="num text-end font-semibold" :class="line.allocate ? 'text-forest' : 'text-ink-3'">{{ line.allocate ? f.qty(line.allocate, unit) : '—' }}</td>
          <td v-if="selectable" class="text-end">
            <button class="btn btn-secondary btn-sm" @click="emit('select', line.lot.id)">{{ t('fifo.pickThis') }}</button>
          </td>
        </tr>
        <tr v-if="!plan.lines.length"><td :colspan="8" class="py-6 text-center text-ink-3">{{ t('fifo.noLots') }}</td></tr>
      </tbody>
    </table>
    <div class="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-3 py-2 text-[12.5px] text-ink-2">
      <span>{{ t('fifo.totalAvailable') }}: <b class="num">{{ f.qty(plan.totalAvailable, unit) }}</b></span>
      <span v-if="showAllocation && plan.requested">{{ t('fifo.requested') }}: <b class="num">{{ f.qty(plan.requested, unit) }}</b></span>
      <span v-if="showAllocation && plan.shortfall" class="font-semibold text-crit">{{ t('fifo.shortfall') }}: {{ f.qty(plan.shortfall, unit) }}</span>
    </div>
  </div>
</template>
