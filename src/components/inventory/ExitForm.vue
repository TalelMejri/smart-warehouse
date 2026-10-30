<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Truck, Undo2, Trash2, ListOrdered } from 'lucide-vue-next'
import type { BlockReason, ExitType } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useDemoStore } from '@/stores/demo'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import LotSelect from './LotSelect.vue'
import GateResult from './GateResult.vue'

/** Stock exits: customer dispatch (QC gate + FIFO), return to supplier, scrap. */
const props = defineProps<{ lotId?: string; productId?: string }>()
const { t } = useI18n()
const wh = useWarehouseStore()
const ui = useUiStore()
const demo = useDemoStore()
const ops = useOps()
const f = useFormat()

const initialLot = props.lotId ?? (props.productId ? wh.plan(props.productId, 0, 'DISPATCH').oldestLotId ?? '' : '')
const form = reactive({ lotId: initialLot, type: 'DISPATCH' as ExitType, quantity: null as number | null, reference: 'SO-2026-0201', reason: '' })
const override = ref('')
type Outcome =
  | { tone: 'blocked'; lot: string; status: string; reasons: BlockReason[] }
  | { tone: 'approved'; lot: string; qty: string; type: ExitType }
  | { tone: 'warning'; lot: string; recommended: string; older: string[] }
const outcome = ref<Outcome | null>(null)
const err = ref('')
const lot = computed(() => wh.lot(form.lotId))

watch(
  () => form.lotId,
  () => {
    form.quantity = lot.value?.quantity ?? null
    outcome.value = null
    err.value = ''
  },
  { immediate: true },
)
watch(() => form.type, () => (outcome.value = null))

const TYPES: { id: ExitType; icon: typeof Truck }[] = [
  { id: 'DISPATCH', icon: Truck },
  { id: 'RETURN_TO_SUPPLIER', icon: Undo2 },
  { id: 'SCRAP', icon: Trash2 },
]

function submit(overrideReason?: string) {
  err.value = ''
  if (!form.lotId) return (err.value = t('common.selectLot'))
  const r = wh.exitStock({ lotId: form.lotId, quantity: Number(form.quantity), type: form.type, reference: form.reference, reason: form.reason, overrideReason }, ui.operatorId)
  ops.report(r)
  if (r.code === 'dispatchBlocked') {
    outcome.value = { tone: 'blocked', lot: form.lotId, status: wh.lot(form.lotId)!.qcStatus, reasons: r.reasons ?? [] }
    demo.signal('qcBlocked')
  } else if (r.code === 'fifoWarning') {
    outcome.value = { tone: 'warning', lot: form.lotId, recommended: r.data?.recommended ?? '', older: r.data?.olderLots ?? [] }
  } else if (r.ok) {
    outcome.value = { tone: 'approved', lot: form.lotId, qty: f.qty(Number(form.quantity), wh.product(wh.lot(form.lotId)?.productId)), type: form.type }
    override.value = ''
  } else err.value = ops.message(r)
}
function useRecommended(id: string) {
  form.lotId = id
}
</script>

<template>
  <div class="grid gap-4 lg:grid-cols-[1fr_1fr]">
    <form class="panel grid gap-3 self-start p-4" novalidate @submit.prevent="submit()">
      <div>
        <span class="label">{{ t('exit.type') }}</span>
        <div class="grid grid-cols-3 gap-2">
          <label v-for="ty in TYPES" :key="ty.id" class="flex cursor-pointer flex-col items-center gap-1 rounded-sm border px-2 py-2.5 text-center text-[13px]" :class="form.type === ty.id ? 'border-forest bg-green-50 font-medium' : 'border-line-strong'">
            <input v-model="form.type" type="radio" :value="ty.id" class="sr-only" />
            <component :is="ty.icon" class="size-4" />{{ t(`exit.${ty.id}`) }}
          </label>
        </div>
      </div>
      <LotSelect id="ex-lot" v-model="form.lotId" />
      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label class="label" for="ex-q">{{ t('field.quantity') }} <span v-if="lot" class="text-ink-3">({{ t('exit.max', { q: f.qty(lot.quantity, wh.product(lot.productId)) }) }})</span></label>
          <input id="ex-q" v-model.number="form.quantity" type="number" min="0" step="any" class="input num" />
        </div>
        <div>
          <label class="label" for="ex-ref">{{ form.type === 'DISPATCH' ? t('field.soReference') : t('field.reference') }}</label>
          <input id="ex-ref" v-model="form.reference" class="input code" />
        </div>
      </div>
      <div>
        <label class="label" for="ex-reason">{{ form.type === 'SCRAP' ? t('field.reason') + ' *' : t('field.reasonOptional') }}</label>
        <input id="ex-reason" v-model="form.reason" class="input" />
      </div>
      <p class="text-[12.5px] text-ink-3">{{ t(`exit.rule.${form.type}`) }}</p>
      <p v-if="err" class="error-text" role="alert">{{ err }}</p>
      <div><button class="btn btn-primary" type="submit"><component :is="TYPES.find((x) => x.id === form.type)!.icon" class="size-4" /> {{ t(`exit.submit.${form.type}`) }}</button></div>
    </form>

    <div>
      <GateResult
        v-if="outcome?.tone === 'blocked'"
        tone="blocked"
        :title="t('gate.blocked')"
        :text="outcome.reasons.includes('PENDING_QC') ? t('gate.qcRequired') : t('gate.notEligible')"
        :rows="[
          { label: t('field.lot'), value: outcome.lot, code: true },
          { label: t('field.productId'), value: wh.lot(outcome.lot)?.productId ?? '', code: true },
          { label: t('field.qcStatus'), value: t(`qc.${outcome.status}`) },
          { label: t('gate.reasons'), value: outcome.reasons.map((r) => t(`block.${r}`)).join(' · ') },
          { label: t('gate.recommended'), value: t(`gate.action.${outcome.reasons[0]}`) },
        ]"
      >
        <RouterLink v-if="outcome.reasons.includes('PENDING_QC')" :to="{ path: '/quality', query: { lot: outcome.lot } }" class="btn btn-secondary btn-sm">{{ t('quality.decide') }}</RouterLink>
      </GateResult>
      <GateResult
        v-else-if="outcome?.tone === 'warning'"
        tone="warning"
        :title="t('fifo.warningTitle')"
        :text="t('fifo.warningText', { lot: outcome.lot, recommended: outcome.recommended })"
        :rows="[{ label: t('fifo.olderAvailable'), value: outcome.older.join(', '), code: true }]"
      >
        <div class="flex flex-wrap items-end gap-2 pt-1">
          <button class="btn btn-green" @click="useRecommended(outcome.recommended)"><ListOrdered class="size-4" /> {{ t('fifo.useRecommended', { id: outcome.recommended }) }}</button>
          <div class="min-w-52 flex-1">
            <label class="label" for="ex-ovr">{{ t('fifo.overrideReason') }}</label>
            <input id="ex-ovr" v-model="override" class="input" :placeholder="t('fifo.overridePh')" />
          </div>
          <button class="btn btn-warn" :disabled="!override.trim()" @click="submit(override)">{{ t('fifo.override') }}</button>
        </div>
      </GateResult>
      <GateResult
        v-else-if="outcome?.tone === 'approved'"
        tone="approved"
        :title="outcome.type === 'DISPATCH' ? t('gate.approved') : t(`exit.done.${outcome.type}`)"
        :text="outcome.type === 'DISPATCH' ? t('gate.approvedText') : undefined"
        :rows="[
          { label: t('field.lot'), value: outcome.lot, code: true },
          { label: t('field.quantity'), value: outcome.qty },
          { label: t('field.remaining'), value: f.qty(wh.lot(outcome.lot)?.quantity, wh.product(wh.lot(outcome.lot)?.productId)) },
        ]"
      />
      <div v-else class="panel p-5 text-[13.5px] text-ink-2">
        <div class="mb-1 font-medium text-ink">{{ t('exit.gateTitle') }}</div>
        {{ t('exit.gateText') }}
      </div>
    </div>
  </div>
</template>
