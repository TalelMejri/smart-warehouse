<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { PackagePlus, Hash, Scale } from 'lucide-vue-next'
import { useWarehouseStore } from '@/stores/warehouse'
import { useLabStore } from '@/stores/lab'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import ScenarioShell from './ScenarioShell.vue'
import GateResult from '@/components/inventory/GateResult.vue'
import OperatorSelect from '@/components/ui/OperatorSelect.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'

/** Scenario D — Stock discrepancy: physical count ≠ digital stock → investigation → authorized, audited adjustment. */
const TAG = 'LAB-D'
const { t } = useI18n()
const wh = useWarehouseStore()
const lab = useLabStore()
const ops = useOps()
const f = useFormat()
const st = lab.get('D')
const physical = ref<number>(238)
const operator = ref('WH-01')
const reason = ref('')
const adjustError = ref('')

const lot = computed(() => wh.lot(st.data.lot))
const count = computed(() => wh.state.counts.find((c) => c.id === st.data.count))
const alert = computed(() => wh.alerts.find((a) => a.type === 'STOCK_DISCREPANCY' && a.lotId === st.data.lot))
const adjEvent = computed(() => [...wh.events].reverse().find((e) => e.type === 'ADJUSTMENT' && e.lotId === st.data.lot))
const steps = computed(() => [t('lab.D.s1'), t('lab.D.s2'), t('lab.D.s3'), t('lab.D.s4')])
const done = computed(() => st.step >= 4)

onMounted(() => {
  if (st.data.lot && !lot.value) lab.reset('D')
})

function create() {
  const p = wh.ensureLabProduct(TAG, 'Fastener Kit FK-8 (scenario D)', 'PACKAGING', 'pcs', null)
  const r = ops.report(wh.labStoredLot({ productId: p.id, quantity: 250, receivedDaysAgo: 15, expiryDate: null, zone: 'RM', tag: TAG }))
  if (r.ok) {
    st.data = { lot: r.data!.id }
    st.step = 1
  }
}
function doCount() {
  if (!lot.value) return
  const r = ops.report(wh.cycleCount(lot.value.id, Number(physical.value), 'WH-02'))
  if (r.ok) {
    st.data.count = (r.data as { countId: string }).countId
    st.step = (r.data as { diff: number }).diff === 0 ? 4 : 2
  }
}
function adjust() {
  adjustError.value = ''
  if (!lot.value) return
  const r = ops.report(wh.adjustStock(lot.value.id, Number(physical.value), reason.value, operator.value))
  if (r.ok) st.step = 4
  else {
    adjustError.value = ops.message(r)
    if (st.step < 3) st.step = 3
  }
}
function reset() {
  wh.resetScenario(TAG, 'SYSTEM')
  lab.reset('D')
  physical.value = 238
  operator.value = 'WH-01'
  reason.value = ''
  adjustError.value = ''
}
</script>

<template>
  <ScenarioShell id="D" :steps="steps" :current="Math.min(st.step, 3)" :done="done" @reset="reset">
    <p class="text-[13.5px] text-ink-2">{{ t('lab.D.intro') }}</p>
    <div class="flex flex-wrap items-end gap-2">
      <button class="btn btn-primary" :disabled="st.step !== 0" @click="create"><PackagePlus class="size-4" /> {{ t('lab.D.btnCreate') }}</button>
      <div class="w-36">
        <label class="label" for="ld-phys">{{ t('count.physical') }}</label>
        <input id="ld-phys" v-model.number="physical" type="number" min="0" class="input num" :disabled="st.step !== 1" />
      </div>
      <button class="btn btn-secondary" :disabled="st.step !== 1" @click="doCount"><Hash class="size-4" /> {{ t('lab.D.btnCount') }}</button>
    </div>

    <div v-if="lot" class="grid grid-cols-3 gap-2 text-center">
      <div class="rounded-sm bg-canvas p-3"><div class="text-[12px] text-ink-3">{{ t('count.digital') }}</div><div class="num text-[22px] font-semibold">{{ f.num(count?.digitalQty ?? lot.quantity) }}</div></div>
      <div class="rounded-sm bg-canvas p-3"><div class="text-[12px] text-ink-3">{{ t('count.physical') }}</div><div class="num text-[22px] font-semibold">{{ count ? f.num(count.physicalQty) : '—' }}</div></div>
      <div class="rounded-sm p-3" :class="count?.diff ? 'bg-crit-50' : 'bg-canvas'"><div class="text-[12px] text-ink-3">{{ t('count.diff') }}</div>
        <div class="num text-[22px] font-semibold" :class="count?.diff ? 'text-crit' : ''">{{ count ? `${count.diff > 0 ? '+' : ''}${f.num(count.diff)}` : '—' }}</div>
        <div v-if="count?.diff" class="num text-[12px] text-crit">{{ f.num((count.diff / count.digitalQty) * 100, 1) }} %</div>
      </div>
    </div>

    <GateResult
      v-if="st.step >= 2 && alert && count?.diff"
      :tone="st.step >= 4 ? 'approved' : 'blocked'"
      :title="st.step >= 4 ? t('lab.D.adjustedTitle') : t('lab.D.discrepancyTitle')"
      :text="st.step >= 4 ? t('lab.D.adjustedText') : t('lab.D.discrepancyText')"
      :rows="[
        { label: t('alerts.alert'), value: `${alert.id} — ${t('alertType.STOCK_DISCREPANCY')}`, code: true },
        { label: t('field.status'), value: t(`status.${alert.status}`) },
      ]"
    />

    <form v-if="st.step >= 2 && st.step < 4" class="panel grid gap-3 p-4 sm:grid-cols-2" @submit.prevent="adjust">
      <h4 class="flex items-center gap-2 font-semibold sm:col-span-2"><Scale class="size-4 text-warn" />{{ t('adjust.title') }}</h4>
      <OperatorSelect id="ld-op" v-model="operator" :label="t('adjust.authorizedBy')" />
      <div>
        <label class="label" for="ld-r">{{ t('field.reason') }} *</label>
        <input id="ld-r" v-model="reason" class="input" :placeholder="t('adjust.reasonPh')" />
      </div>
      <p class="text-[12.5px] text-ink-3 sm:col-span-2">{{ t('lab.D.tryHint') }}</p>
      <p v-if="adjustError" class="error-text sm:col-span-2" role="alert">{{ adjustError }}</p>
      <div class="sm:col-span-2"><button class="btn btn-warn" type="submit"><Scale class="size-4" /> {{ t('adjust.submit') }} ({{ f.num(count?.digitalQty) }} → {{ f.num(physical) }})</button></div>
    </form>

    <div v-if="adjEvent" class="panel overflow-x-auto">
      <div class="panel-head"><h4 class="panel-title">{{ t('lab.D.auditRecord') }}</h4><StatusBadge kind="event" :value="adjEvent.status" /></div>
      <dl class="grid grid-cols-2 gap-x-6 gap-y-2 p-4 text-[13px] sm:grid-cols-4">
        <div><dt class="text-ink-3">{{ t('audit.eventId') }}</dt><dd class="code">{{ adjEvent.id }}</dd></div>
        <div><dt class="text-ink-3">{{ t('audit.timestamp') }}</dt><dd class="code">{{ f.dateTime(adjEvent.ts) }}</dd></div>
        <div><dt class="text-ink-3">{{ t('common.operator') }}</dt><dd class="code">{{ adjEvent.operatorId }}</dd></div>
        <div><dt class="text-ink-3">{{ t('audit.change') }}</dt><dd class="code">{{ adjEvent.previousValue }} → {{ adjEvent.newValue }}</dd></div>
        <div class="col-span-2 sm:col-span-4"><dt class="text-ink-3">{{ t('field.reason') }}</dt><dd>{{ adjEvent.reason }}</dd></div>
      </dl>
    </div>
  </ScenarioShell>
</template>
