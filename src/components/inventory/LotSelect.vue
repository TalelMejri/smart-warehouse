<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Lot } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'

const props = defineProps<{ id: string; label?: string; filter?: (l: Lot) => boolean; placeholder?: string }>()
const model = defineModel<string>({ required: true })
const { t } = useI18n()
const wh = useWarehouseStore()
const options = computed(() => wh.onHand.filter((l) => l.stockStatus === 'IN_STOCK' && (!props.filter || props.filter(l))).sort((a, b) => a.id.localeCompare(b.id)))
</script>

<template>
  <div>
    <label class="label" :for="id">{{ label ?? t('field.lot') }}</label>
    <select :id="id" v-model="model" class="input">
      <option value="">{{ placeholder ?? t('common.selectLot') }}</option>
      <option v-for="l in options" :key="l.id" :value="l.id">{{ l.id }} — {{ wh.product(l.productId)?.name }} ({{ wh.location(l) ?? t('common.noLocation') }}, {{ t(`qc.${l.qcStatus}`) }})</option>
    </select>
  </div>
</template>
