<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { PackagePlus, ClipboardList, Warehouse, Bell } from 'lucide-vue-next'
import type { BlockReason } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useLabStore } from '@/stores/lab'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import { suggestLocation } from '@/rules/stock'
import { addDays } from '@/utils/date'
import ScenarioShell from './ScenarioShell.vue'
import GateResult from '@/components/inventory/GateResult.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'

/** Scenario C — Expired product: an expired lot is flagged automatically and blocked at picking. */
const TAG = 'LAB-C'
const { t } = useI18n()
const wh = useWarehouseStore()
const lab = useLabStore()
const ui = useUiStore()
const ops = useOps()
const f = useFormat()
const st = lab.get('C')

const lot = computed(() => wh.lot(st.data.lot))
const product = computed(() => wh.product(lot.value?.productId))
const flagEvent = computed(() => wh.events.find((e) => e.type === 'EXPIRY_FLAG' && e.lotId === st.data.lot))
const alert = computed(() => wh.alerts.find((a) => a.type === 'EXPIRED' && a.lotId === st.data.lot))
const reasons = computed(() => (st.data.reasons ? (st.data.reasons.split(',') as BlockReason[]) : []))
const steps = computed(() => [t('lab.C.s1'), t('lab.C.s2'), t('lab.C.s3'), t('lab.C.s4')])
const done = computed(() => st.step >= 4)

onMounted(() => {
  if (st.data.lot && !lot.value) lab.reset('C')
})

function addExpired() {
  const p = wh.ensureLabProduct(TAG, 'Sealant Cartridge SC-1 (scenario C)', 'RAW_MATERIAL', 'pcs', 180)
  const r = wh.labStoredLot({ productId: p.id, quantity: 120, receivedDaysAgo: 185, expiryDate: addDays(wh.today, -3), zone: 'RM', tag: TAG })
  ops.report(r, { silentOk: true })
  if (r.ok) {
    st.data = { lot: r.data!.id }
    st.step = 1
    ui.notify('warning', t('lab.C.flagged', { id: r.data!.id }))
  }
}
function attemptPick() {
  if (!lot.value) return
  const r = wh.productionPick({ productId: lot.value.productId, quantity: 20, lotId: lot.value.id, reference: 'MO-LAB-C01' }, 'WH-01')
  ops.report(r)
  if (r.code === 'pickBlocked') {
    st.data.reasons = (r.reasons ?? []).join(',')
    st.step = 2
  }
}
function viewAlert() {
  st.step = 3
}
function quarantine() {
  if (!lot.value) return
  const pos = suggestLocation(lot.value, product.value, 'RET', wh.lots, wh.today)
  if (!pos) return ui.notify('error', t('ops.noSpace', { zone: 'RET' }))
  const r = ops.report(wh.moveLot(lot.value.id, pos.shelf, pos.position, 'WH-01', t('lab.C.moveReason')))
  if (r.ok) st.step = 4
}
function reset() {
  wh.resetScenario(TAG, 'SYSTEM')
  lab.reset('C')
}
</script>

<template>
  <ScenarioShell id="C" :steps="steps" :current="Math.min(st.step, 3)" :done="done" @reset="reset">
    <p class="text-[13.5px] text-ink-2">{{ t('lab.C.intro') }}</p>
    <div class="flex flex-wrap gap-2">
      <button class="btn btn-primary" :disabled="st.step !== 0" @click="addExpired"><PackagePlus class="size-4" /> {{ t('lab.C.btnAdd') }}</button>
      <button class="btn btn-secondary" :disabled="st.step !== 1" @click="attemptPick"><ClipboardList class="size-4" /> {{ t('lab.C.btnPick') }}</button>
      <button class="btn btn-secondary" :disabled="st.step !== 2" @click="viewAlert"><Bell class="size-4" /> {{ t('lab.C.btnAlert') }}</button>
      <button class="btn btn-primary" :disabled="st.step !== 3" @click="quarantine"><Warehouse class="size-4" /> {{ t('lab.C.btnMove') }}</button>
    </div>

    <div v-if="lot" class="space-y-1 rounded-sm border border-line bg-canvas/60 px-3 py-2 text-[13.5px]">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
        <RouterLink :to="`/lots/${lot.id}`" class="code link font-semibold">{{ lot.id }}</RouterLink>
        <span>{{ product?.name }}</span>
        <span class="code">{{ t('field.expiry') }}: {{ lot.expiryDate }}</span>
        <span class="code text-ink-2">{{ wh.location(lot) }}</span>
        <StatusBadge kind="qc" :value="lot.qcStatus" />
      </div>
      <p v-if="flagEvent" class="text-[12.5px] text-ink-2">{{ t('lab.C.flagEvent', { ev: flagEvent.id, ts: f.dateTime(flagEvent.ts) }) }}</p>
    </div>

    <GateResult
      v-if="st.step >= 2"
      tone="blocked"
      :title="t('gate.pickBlocked')"
      :text="t('lab.C.blockedText')"
      :rows="[
        { label: t('field.lot'), value: lot?.id ?? '', code: true },
        { label: t('field.expiry'), value: `${lot?.expiryDate} (${t('expiry.daysAgo', { n: 3 })})` },
        { label: t('gate.reasons'), value: reasons.map((r) => t(`block.${r}`)).join(' · ') },
        { label: t('gate.recommended'), value: t('gate.action.EXPIRED') },
      ]"
    />

    <div v-if="st.step >= 3 && alert" class="panel flex flex-wrap items-start gap-3 border-s-4 border-s-crit p-3.5">
      <StatusBadge kind="severity" :value="alert.severity" />
      <div class="min-w-0 flex-1 text-[13.5px]">
        <div class="font-semibold">{{ t('alertType.EXPIRED') }} <span class="code ms-1 text-[12.5px] text-ink-3">{{ alert.id }}</span></div>
        <div class="text-ink-2">{{ t('alertMsg.EXPIRED', { lot: lot?.id ?? '', days: alert.data.days, expiry: alert.data.expiry }) }}</div>
        <div class="mt-0.5"><span class="font-medium text-forest">{{ t('alerts.action') }}:</span> {{ t('alertAction.EXPIRED') }}</div>
      </div>
      <StatusBadge kind="alert" :value="alert.status" />
      <RouterLink to="/alerts" class="btn btn-ghost btn-sm">{{ t('nav.alerts') }}</RouterLink>
    </div>
  </ScenarioShell>
</template>
