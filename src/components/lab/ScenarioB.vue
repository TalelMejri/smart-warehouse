<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PackagePlus, ClipboardList, ListOrdered } from 'lucide-vue-next'
import { useWarehouseStore } from '@/stores/warehouse'
import { useLabStore } from '@/stores/lab'
import { useDemoStore } from '@/stores/demo'
import { useOps } from '@/composables/useOps'
import { addDays } from '@/utils/date'
import ScenarioShell from './ScenarioShell.vue'
import GateResult from '@/components/inventory/GateResult.vue'
import FifoTable from '@/components/inventory/FifoTable.vue'

/** Scenario B — FIFO violation: newer lots placed in front of older ones must not be picked first. */
const TAG = 'LAB-B'
const { t } = useI18n()
const wh = useWarehouseStore()
const lab = useLabStore()
const demo = useDemoStore()
const ops = useOps()
const st = lab.get('B')
const override = ref('')

const productId = computed(() => st.data.product ?? '')
const plan = computed(() => wh.plan(productId.value, 50, 'PICK'))
const steps = computed(() => [t('lab.B.s1'), t('lab.B.s2'), t('lab.B.s3')])
const done = computed(() => st.step >= 3)

onMounted(() => {
  if (st.data.old && !wh.lot(st.data.old)) lab.reset('B')
})

function create() {
  const p = wh.ensureLabProduct(TAG, 'Polymer Additive PA-3 (scenario B)', 'RAW_MATERIAL', 'kg', 365)
  const a = wh.labStoredLot({ productId: p.id, quantity: 200, receivedDaysAgo: 24, expiryDate: addDays(wh.today, 340), zone: 'RM', tag: TAG })
  const b = wh.labStoredLot({ productId: p.id, quantity: 200, receivedDaysAgo: 2, expiryDate: addDays(wh.today, 362), zone: 'RM', tag: TAG })
  if (!a.ok || !b.ok) return ops.report(!a.ok ? a : b)
  st.data = { product: p.id, old: a.data!.id, new: b.data!.id }
  st.step = 1
  ops.report({ ok: true, code: 'labLotsCreated', params: { a: a.data!.id, b: b.data!.id } })
}
function pickNewest() {
  const r = wh.productionPick({ productId: productId.value, quantity: 50, lotId: st.data.new, reference: 'MO-LAB-B01' }, 'WH-01')
  ops.report(r)
  if (r.code === 'fifoWarning') {
    st.step = 2
    demo.signal('fifoWarning')
  }
}
function follow() {
  const r = ops.report(wh.productionPick({ productId: productId.value, quantity: 50, lotId: st.data.old, reference: 'MO-LAB-B01' }, 'WH-01'))
  if (r.ok) finish('followed')
}
function forceOverride() {
  const r = ops.report(wh.productionPick({ productId: productId.value, quantity: 50, lotId: st.data.new, reference: 'MO-LAB-B01', overrideReason: override.value }, 'WH-01'))
  if (r.ok) finish('override')
}
function finish(outcome: string) {
  st.data.outcome = outcome
  st.step = 3
  demo.signal('fifoResolved')
}
function reset() {
  wh.resetScenario(TAG, 'SYSTEM')
  lab.reset('B')
  override.value = ''
}
</script>

<template>
  <ScenarioShell id="B" :steps="steps" :current="Math.min(st.step, 2)" :done="done" @reset="reset">
    <p class="text-[13.5px] text-ink-2">{{ t('lab.B.intro') }}</p>
    <div class="flex flex-wrap gap-2">
      <button class="btn btn-primary" :disabled="st.step !== 0" @click="create"><PackagePlus class="size-4" /> {{ t('lab.B.btnCreate') }}</button>
      <button class="btn btn-secondary" :disabled="st.step !== 1" @click="pickNewest"><ClipboardList class="size-4" /> {{ t('lab.B.btnPickNew', { id: st.data.new ?? '…' }) }}</button>
    </div>

    <GateResult
      v-if="st.step === 2"
      tone="warning"
      :title="t('fifo.warningTitle')"
      :text="t('fifo.warningText', { lot: st.data.new, recommended: st.data.old })"
      :rows="[
        { label: t('fifo.selected'), value: `${st.data.new} (${t('fifo.newest')})`, code: true },
        { label: t('fifo.recommended'), value: `${st.data.old} (${t('fifo.oldest')})`, code: true },
      ]"
    >
      <div class="flex flex-wrap items-end gap-2 pt-1">
        <button class="btn btn-green" @click="follow"><ListOrdered class="size-4" /> {{ t('fifo.useRecommended', { id: st.data.old }) }}</button>
        <div class="min-w-56 flex-1">
          <label class="label" for="lb-ovr">{{ t('fifo.overrideReason') }}</label>
          <input id="lb-ovr" v-model="override" class="input" :placeholder="t('fifo.overridePh')" />
        </div>
        <button class="btn btn-warn" :disabled="!override.trim()" @click="forceOverride">{{ t('fifo.override') }}</button>
      </div>
    </GateResult>

    <GateResult
      v-if="done"
      :tone="st.data.outcome === 'followed' ? 'approved' : 'warning'"
      :title="st.data.outcome === 'followed' ? t('lab.B.followedTitle') : t('lab.B.overrideTitle')"
      :text="st.data.outcome === 'followed' ? t('lab.B.followedText', { id: st.data.old }) : t('lab.B.overrideText')"
    />

    <div v-if="productId" class="panel overflow-hidden">
      <div class="panel-head"><h4 class="panel-title">{{ t('pick.sequence') }}</h4><span class="text-[12.5px] text-ink-3">{{ t('lab.B.tableNote') }}</span></div>
      <FifoTable :plan="plan" show-allocation />
    </div>
  </ScenarioShell>
</template>
