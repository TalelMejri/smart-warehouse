<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Search, Map as MapIcon } from 'lucide-vue-next'
import type { QcStatus, ZoneCode } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useFormat } from '@/composables/useFormat'
import { ZONE_ORDER, zoneOfShelf } from '@/data/layout'
import { expiryState, type ExpiryState } from '@/rules/stock'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const f = useFormat()
const q = ref('')
const zone = ref<ZoneCode | '' | 'NONE'>('')
const qc = ref<QcStatus | ''>('')
const exp = ref<ExpiryState | ''>('')

const rows = computed(() =>
  wh.onHand
    .filter((l) => {
      const p = wh.product(l.productId)
      const s = q.value.trim().toLowerCase()
      if (s && !`${l.id} ${l.productId} ${p?.name} ${l.supplier} ${l.shelfId ?? ''}`.toLowerCase().includes(s)) return false
      if (zone.value === 'NONE' ? !!l.shelfId : zone.value && zoneOfShelf(l.shelfId) !== zone.value) return false
      if (qc.value && l.qcStatus !== qc.value) return false
      if (exp.value && expiryState(l, wh.today, wh.settings) !== exp.value) return false
      return true
    })
    .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true })),
)
</script>

<template>
  <div class="mb-3 flex flex-wrap gap-2">
    <div class="relative min-w-56 flex-1 sm:max-w-xs">
      <Search class="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
      <input v-model="q" class="input ps-9" :placeholder="t('stock.search')" :aria-label="t('stock.search')" />
    </div>
    <select v-model="zone" class="input w-auto" :aria-label="t('field.zone')">
      <option value="">{{ t('common.allZones') }}</option>
      <option v-for="z in ZONE_ORDER" :key="z" :value="z">{{ t(`zone.${z}`) }}</option>
      <option value="NONE">{{ t('common.noLocation') }}</option>
    </select>
    <select v-model="qc" class="input w-auto" :aria-label="t('field.qcStatus')">
      <option value="">{{ t('common.allQc') }}</option>
      <option v-for="s in ['APPROVED', 'PENDING_QC', 'REJECTED', 'EXPIRED']" :key="s" :value="s">{{ t(`qc.${s}`) }}</option>
    </select>
    <select v-model="exp" class="input w-auto" :aria-label="t('field.expiry')">
      <option value="">{{ t('common.allExpiry') }}</option>
      <option v-for="s in ['EXPIRED', 'CRITICAL', 'WARNING', 'OK', 'NONE']" :key="s" :value="s">{{ t(`expiry.${s}`) }}</option>
    </select>
    <span class="num ms-auto self-center text-[13px] text-ink-3">{{ t('stock.count', { n: rows.length }) }}</span>
  </div>
  <div class="panel overflow-x-auto">
    <table class="table min-w-[900px]">
      <thead>
        <tr>
          <th>{{ t('field.lot') }}</th><th>{{ t('field.product') }}</th><th>{{ t('field.location') }}</th><th class="text-end">{{ t('field.quantity') }}</th>
          <th>{{ t('field.received') }}</th><th>{{ t('field.expiry') }}</th><th>{{ t('field.qcStatus') }}</th><th />
        </tr>
      </thead>
      <tbody>
        <tr v-for="l in rows" :key="l.id">
          <td><RouterLink :to="`/lots/${l.id}`" class="code link">{{ l.id }}</RouterLink></td>
          <td><div class="font-medium">{{ wh.product(l.productId)?.name }}</div><div class="code text-[12px] text-ink-3">{{ l.productId }}</div></td>
          <td class="code text-[13px]" :class="!l.shelfId && 'font-semibold text-warn'">{{ wh.location(l) ?? t('common.noLocation') }}</td>
          <td class="num text-end">{{ f.qty(l.quantity, wh.product(l.productId)) }}</td>
          <td class="code text-[13px]">{{ f.date(l.receivedAt) }}</td>
          <td><span class="code text-[13px]">{{ f.date(l.expiryDate) }}</span> <StatusBadge v-if="['EXPIRED', 'CRITICAL', 'WARNING'].includes(expiryState(l, wh.today, wh.settings))" kind="expiry" :value="expiryState(l, wh.today, wh.settings)" /></td>
          <td><StatusBadge kind="qc" :value="l.qcStatus" /> <StatusBadge v-if="l.stockStatus === 'STAGED'" kind="stock" value="STAGED" /></td>
          <td class="text-end"><RouterLink v-if="l.shelfId" :to="`/map?focus=${l.id}`" class="btn btn-ghost btn-sm" :aria-label="t('product.showOnMap')"><MapIcon class="size-4" /></RouterLink></td>
        </tr>
      </tbody>
    </table>
    <EmptyState v-if="!rows.length" :title="t('common.noResults')" />
  </div>
</template>
