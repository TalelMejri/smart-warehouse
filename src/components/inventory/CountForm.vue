<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Hash, Scale } from 'lucide-vue-next'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import LotSelect from './LotSelect.vue'
import OperatorSelect from '@/components/ui/OperatorSelect.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'

/** Cycle count (physical vs digital) and authorized stock adjustment with audit record. */
const props = defineProps<{ lotId?: string }>()
const { t } = useI18n()
const wh = useWarehouseStore()
const ui = useUiStore()
const ops = useOps()
const f = useFormat()
const form = reactive({ lotId: props.lotId ?? '', physical: null as number | null })
const adj = reactive({ qty: null as number | null, reason: '', operator: 'SUP-01' })
const err = ref('')
const adjErr = ref('')
const lot = computed(() => wh.lot(form.lotId))
const unit = computed(() => wh.product(lot.value?.productId)?.unit)
const lastCount = computed(() => [...wh.state.counts].reverse().find((c) => c.lotId === form.lotId))
const counts = computed(() => [...wh.state.counts].reverse().slice(0, 8))
watch(() => form.lotId, () => ((form.physical = null), (adj.qty = null), (err.value = ''), (adjErr.value = '')))

function count() {
  err.value = ''
  if (!form.lotId) return (err.value = t('common.selectLot'))
  if (form.physical === null || form.physical === undefined || (form.physical as unknown) === '') return (err.value = t('ops.invalidQuantity'))
  const r = ops.report(wh.cycleCount(form.lotId, Number(form.physical), ui.operatorId))
  if (r.ok) adj.qty = Number(form.physical)
  else err.value = ops.message(r)
}
function adjust() {
  adjErr.value = ''
  const r = ops.report(wh.adjustStock(form.lotId, Number(adj.qty), adj.reason, adj.operator))
  if (r.ok) adj.reason = ''
  else adjErr.value = ops.message(r)
}
</script>

<template>
  <div class="grid gap-4 lg:grid-cols-2">
    <div class="space-y-4">
      <form class="panel grid gap-3 p-4" novalidate @submit.prevent="count">
        <h3 class="panel-title flex items-center gap-2"><Hash class="size-4 text-green" />{{ t('count.title') }}</h3>
        <p class="text-[13px] text-ink-2">{{ t('count.intro') }}</p>
        <LotSelect id="ct-lot" v-model="form.lotId" />
        <div v-if="lot" class="grid grid-cols-2 gap-3">
          <div class="rounded-sm bg-canvas p-3">
            <div class="text-[12px] text-ink-3">{{ t('count.digital') }}</div>
            <div class="num text-[20px] font-semibold">{{ f.qty(lot.quantity, unit) }}</div>
          </div>
          <div>
            <label class="label" for="ct-phys">{{ t('count.physical') }}</label>
            <input id="ct-phys" v-model.number="form.physical" type="number" min="0" step="any" class="input num text-[16px]" />
          </div>
        </div>
        <p v-if="err" class="error-text" role="alert">{{ err }}</p>
        <div><button class="btn btn-primary" type="submit" :disabled="!lot"><Hash class="size-4" /> {{ t('count.submit') }}</button></div>
      </form>

      <form v-if="lot && lastCount" class="panel grid gap-3 p-4" novalidate @submit.prevent="adjust">
        <h3 class="panel-title flex items-center gap-2"><Scale class="size-4 text-warn" />{{ t('adjust.title') }}</h3>
        <div class="flex flex-wrap items-center gap-2 text-[13px]">
          {{ t('adjust.lastCount') }}: <span class="code">{{ lastCount.id }}</span>
          <StatusBadge kind="count" :value="lastCount.status" />
          <span class="num" :class="lastCount.diff ? 'font-semibold text-crit' : 'text-green-700'">{{ lastCount.diff > 0 ? '+' : '' }}{{ f.num(lastCount.diff, 2) }} {{ unit ? t(`unit.${unit}`) : '' }}</span>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="label" for="ad-q">{{ t('adjust.newQty') }}</label>
            <input id="ad-q" v-model.number="adj.qty" type="number" min="0" step="any" class="input num" />
          </div>
          <OperatorSelect id="ad-op" v-model="adj.operator" :label="t('adjust.authorizedBy')" />
        </div>
        <div>
          <label class="label" for="ad-r">{{ t('field.reason') }} *</label>
          <input id="ad-r" v-model="adj.reason" class="input" :placeholder="t('adjust.reasonPh')" />
        </div>
        <p class="text-[12.5px] text-ink-3">{{ t('adjust.rule') }}</p>
        <p v-if="adjErr" class="error-text" role="alert">{{ adjErr }}</p>
        <div><button class="btn btn-warn" type="submit"><Scale class="size-4" /> {{ t('adjust.submit') }}</button></div>
      </form>
    </div>

    <section class="panel self-start">
      <div class="panel-head"><h3 class="panel-title">{{ t('count.recent') }}</h3></div>
      <div class="overflow-x-auto">
        <table class="table">
          <thead><tr><th>{{ t('count.id') }}</th><th>{{ t('field.lot') }}</th><th class="text-end">{{ t('count.digital') }}</th><th class="text-end">{{ t('count.physical') }}</th><th class="text-end">{{ t('count.diff') }}</th><th>{{ t('field.status') }}</th></tr></thead>
          <tbody>
            <tr v-for="c in counts" :key="c.id">
              <td class="code text-[12.5px]">{{ c.id }}</td>
              <td><button class="code link" @click="form.lotId = c.lotId">{{ c.lotId }}</button></td>
              <td class="num text-end">{{ f.num(c.digitalQty, 2) }}</td>
              <td class="num text-end">{{ f.num(c.physicalQty, 2) }}</td>
              <td class="num text-end" :class="c.diff !== 0 && 'font-semibold text-crit'">{{ c.diff > 0 ? '+' : '' }}{{ f.num(c.diff, 2) }}</td>
              <td><StatusBadge kind="count" :value="c.status" /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
