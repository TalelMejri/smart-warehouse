<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PackagePlus, Truck, ShieldCheck } from 'lucide-vue-next'
import type { BlockReason } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useLabStore } from '@/stores/lab'
import { useDemoStore } from '@/stores/demo'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import ScenarioShell from './ScenarioShell.vue'
import GateResult from '@/components/inventory/GateResult.vue'
import QcDecisionDialog from '@/components/inventory/QcDecisionDialog.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'

/** Scenario A — Quality control failure: a lot awaiting QC must never reach a customer. */
const TAG = 'LAB-A'
const { t } = useI18n()
const wh = useWarehouseStore()
const lab = useLabStore()
const demo = useDemoStore()
const ops = useOps()
const f = useFormat()
const st = lab.get('A')
const qcOpen = ref(false)
const blockedReasons = ref<BlockReason[]>([])

const lot = computed(() => wh.lot(st.data.lot))
const product = computed(() => wh.product(lot.value?.productId))
const steps = computed(() => [t('lab.A.s1'), t('lab.A.s2'), t('lab.A.s3'), t('lab.A.s4')])
const done = computed(() => st.step >= 4)

onMounted(() => {
  if (st.data.lot && !lot.value) lab.reset('A')
  if (st.step >= 2 && lot.value) blockedReasons.value = ['PENDING_QC']
})

function receive() {
  const p = wh.ensureLabProduct(TAG, 'Sealed Enclosure SE-9 (scenario A)', 'FINISHED', 'pcs', null)
  const r = ops.report(wh.receiveLot({ productId: p.id, quantity: 40, zone: 'QCQ', expiryDate: null, reference: 'MO-LAB-A01', tag: TAG }, 'PRD-01'))
  if (r.ok) {
    st.data.lot = r.data!.id
    st.step = 1
  }
}
function dispatch() {
  if (!lot.value) return
  const r = wh.exitStock({ lotId: lot.value.id, quantity: 40, type: 'DISPATCH', reference: 'SO-LAB-A01' }, 'SHP-01')
  ops.report(r, { silentOk: true })
  if (r.code === 'dispatchBlocked') {
    blockedReasons.value = r.reasons ?? []
    st.step = 2
    demo.signal('qcBlocked')
  } else if (r.ok) {
    st.step = 4
    demo.signal('qcDispatchApproved')
  }
}
function approved() {
  qcOpen.value = false
  if (wh.lot(st.data.lot)?.qcStatus === 'APPROVED') st.step = 3
}
function reset() {
  wh.resetScenario(TAG, 'SYSTEM')
  lab.reset('A')
  blockedReasons.value = []
}
</script>

<template>
  <ScenarioShell id="A" :steps="steps" :current="Math.min(st.step, 3)" :done="done" @reset="reset">
    <p class="text-[13.5px] text-ink-2">{{ t('lab.A.intro') }}</p>

    <div class="flex flex-wrap gap-2">
      <button class="btn btn-primary" :disabled="st.step !== 0" @click="receive"><PackagePlus class="size-4" /> {{ t('lab.A.btnReceive') }}</button>
      <button class="btn btn-secondary" :disabled="st.step !== 1" @click="dispatch"><Truck class="size-4" /> {{ t('lab.A.btnDispatch') }}</button>
      <button class="btn btn-green" :disabled="st.step !== 2" @click="qcOpen = true"><ShieldCheck class="size-4" /> {{ t('lab.A.btnApprove') }}</button>
      <button class="btn btn-primary" :disabled="st.step !== 3" @click="dispatch"><Truck class="size-4" /> {{ t('lab.A.btnRetry') }}</button>
    </div>

    <div v-if="lot" class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-sm border border-line bg-canvas/60 px-3 py-2 text-[13.5px]">
      <RouterLink :to="`/lots/${lot.id}`" class="code link font-semibold">{{ lot.id }}</RouterLink>
      <span>{{ product?.name }}</span>
      <span class="num">{{ f.qty(lot.initialQuantity, product) }}</span>
      <span class="code text-ink-2">{{ wh.location(lot) ?? t('place.CUSTOMER') }}</span>
      <StatusBadge kind="qc" :value="lot.qcStatus" />
      <StatusBadge v-if="lot.stockStatus !== 'IN_STOCK'" kind="stock" :value="lot.stockStatus" />
    </div>

    <GateResult
      v-if="st.step === 2 || (st.step === 3 && blockedReasons.length)"
      tone="blocked"
      :title="t('gate.blocked')"
      :text="t('gate.qcRequired')"
      :rows="[
        { label: t('field.productId'), value: product?.id ?? '', code: true },
        { label: t('field.lot'), value: lot?.id ?? '', code: true },
        { label: t('field.qcStatus'), value: st.step === 2 ? t('qc.PENDING_QC') : t('lab.A.wasPending') },
        { label: t('gate.explanation'), value: t('lab.A.why') },
        { label: t('gate.recommended'), value: t('gate.action.PENDING_QC') },
      ]"
    />
    <GateResult
      v-if="done"
      tone="approved"
      :title="t('gate.approved')"
      :text="t('gate.approvedText')"
      :rows="[
        { label: t('field.lot'), value: lot?.id ?? '', code: true },
        { label: t('field.qcDecision'), value: `${lot?.qcBy} · ${f.dateTime(lot?.qcAt)}`, code: true },
        { label: t('field.stockStatus'), value: t(`stock.${lot?.stockStatus}`) },
      ]"
    />
  </ScenarioShell>

  <QcDecisionDialog :open="qcOpen" :lot-id="st.data.lot ?? null" preset="APPROVED" @close="qcOpen = false" @done="approved" />
</template>
