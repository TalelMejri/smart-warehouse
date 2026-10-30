<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ShieldCheck, ShieldX } from 'lucide-vue-next'
import { useWarehouseStore } from '@/stores/warehouse'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import UiModal from '@/components/ui/UiModal.vue'
import OperatorSelect from '@/components/ui/OperatorSelect.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'

/** QC decision: requires a QC inspector (role check) — operator and timestamp are recorded. */
const props = defineProps<{ open: boolean; lotId: string | null; preset?: 'APPROVED' | 'REJECTED' }>()
const emit = defineEmits<{ close: []; done: [decision: 'APPROVED' | 'REJECTED'] }>()
const { t } = useI18n()
const wh = useWarehouseStore()
const ops = useOps()
const f = useFormat()
const decision = ref<'APPROVED' | 'REJECTED'>('APPROVED')
const operator = ref('QC-01')
const reason = ref('')
const err = ref('')
const lot = computed(() => wh.lot(props.lotId))
watch(
  () => props.open,
  (o) => {
    if (o) {
      decision.value = props.preset ?? 'APPROVED'
      reason.value = ''
      err.value = ''
    }
  },
)
function submit() {
  if (!props.lotId) return
  const r = ops.report(wh.qcDecision(props.lotId, decision.value, operator.value, reason.value))
  if (r.ok) emit('done', decision.value)
  else err.value = ops.message(r)
}
</script>

<template>
  <UiModal :open="open" :title="t('quality.decisionTitle')" @close="emit('close')">
    <div v-if="lot" class="space-y-3">
      <div class="flex flex-wrap items-center gap-2 rounded-sm bg-canvas px-3 py-2 text-[13.5px]">
        <span class="code font-semibold">{{ lot.id }}</span>
        <span>{{ wh.product(lot.productId)?.name }}</span>
        <span class="num text-ink-2">{{ f.qty(lot.quantity, wh.product(lot.productId)) }}</span>
        <StatusBadge kind="qc" :value="lot.qcStatus" class="ms-auto" />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <label class="flex cursor-pointer items-center gap-2 rounded-sm border-2 px-3 py-2.5 text-sm font-medium" :class="decision === 'APPROVED' ? 'border-green bg-green-50 text-green-700' : 'border-line'">
          <input v-model="decision" type="radio" value="APPROVED" class="sr-only" /><ShieldCheck class="size-5" /> {{ t('quality.approve') }}
        </label>
        <label class="flex cursor-pointer items-center gap-2 rounded-sm border-2 px-3 py-2.5 text-sm font-medium" :class="decision === 'REJECTED' ? 'border-crit bg-crit-50 text-crit' : 'border-line'">
          <input v-model="decision" type="radio" value="REJECTED" class="sr-only" /><ShieldX class="size-5" /> {{ t('quality.reject') }}
        </label>
      </div>
      <OperatorSelect id="qc-op" v-model="operator" :label="t('quality.inspector')" />
      <div>
        <label class="label" for="qc-r">{{ decision === 'REJECTED' ? t('quality.rejectReason') + ' *' : t('quality.notes') }}</label>
        <input id="qc-r" v-model="reason" class="input" :placeholder="decision === 'REJECTED' ? t('quality.rejectPh') : t('quality.notesPh')" />
      </div>
      <p class="text-[12.5px] text-ink-3">{{ t('quality.recordNote') }}</p>
      <p v-if="err" class="error-text" role="alert">{{ err }}</p>
    </div>
    <template #footer>
      <button class="btn btn-secondary" @click="emit('close')">{{ t('common.cancel') }}</button>
      <button class="btn" :class="decision === 'APPROVED' ? 'btn-green' : 'btn-danger'" @click="submit">
        <component :is="decision === 'APPROVED' ? ShieldCheck : ShieldX" class="size-4" /> {{ decision === 'APPROVED' ? t('quality.confirmApprove') : t('quality.confirmReject') }}
      </button>
    </template>
  </UiModal>
</template>
