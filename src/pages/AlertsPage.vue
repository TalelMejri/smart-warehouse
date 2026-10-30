<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { CheckCheck, Settings2, Cpu, BellOff } from 'lucide-vue-next'
import type { Alert, AlertType, Severity } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useDemoStore } from '@/stores/demo'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import { SEVERITY_RANK } from '@/rules/alerts'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import UiModal from '@/components/ui/UiModal.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const ui = useUiStore()
const demo = useDemoStore()
const ops = useOps()
const f = useFormat()

const TYPES: AlertType[] = ['EXPIRED', 'EXPIRING_SOON', 'LOW_STOCK', 'MISSING_LOCATION', 'PENDING_QC', 'REJECTED', 'FIFO_VIOLATION', 'STOCK_DISCREPANCY']
const status = ref<'OPEN' | 'RESOLVED' | ''>('OPEN')
const type = ref<AlertType | ''>('')
const sev = ref<Severity | ''>('')
const resolving = ref<Alert | null>(null)
const note = ref('')
const cfg = reactive({ ...wh.settings })

const list = computed(() =>
  wh.alerts
    .filter((a) => (!status.value || a.status === status.value) && (!type.value || a.type === type.value) && (!sev.value || a.severity === sev.value))
    .sort((a, b) => (a.status === b.status ? SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || b.createdAt.localeCompare(a.createdAt) : a.status === 'OPEN' ? -1 : 1)),
)
const counts = computed(() => ({
  CRITICAL: wh.openAlerts.filter((a) => a.severity === 'CRITICAL').length,
  WARNING: wh.openAlerts.filter((a) => a.severity === 'WARNING').length,
  INFO: wh.openAlerts.filter((a) => a.severity === 'INFO').length,
}))
const byType = computed(() => TYPES.map((tp) => ({ tp, n: wh.openAlerts.filter((a) => a.type === tp).length })))

function message(a: Alert) {
  const p = wh.product(a.productId)
  return t(`alertMsg.${a.type}`, { ...a.data, lot: a.lotId ?? '', product: p?.name ?? a.productId ?? '', unit: a.data.unit ? t(`unit.${a.data.unit}`) : p ? t(`unit.${p.unit}`) : '' })
}
function startResolve(a: Alert) {
  resolving.value = a
  note.value = ''
}
function resolve() {
  if (!resolving.value) return
  const r = ops.report(wh.resolveAlert(resolving.value.id, ui.operatorId, note.value))
  if (r.ok) resolving.value = null
}
function saveCfg() {
  ops.report(wh.updateSettings({ expiryCriticalDays: Number(cfg.expiryCriticalDays), expiryWarningDays: Number(cfg.expiryWarningDays), pendingQcMaxHours: Number(cfg.pendingQcMaxHours) }))
}
onMounted(() => demo.signal('alertsReviewed'))
</script>

<template>
  <PageHeader :title="t('alerts.title')" :subtitle="t('alerts.subtitle')" />

  <div class="mb-4 grid gap-4 lg:grid-cols-[1fr_340px]">
    <div class="space-y-4">
      <div class="flex flex-wrap gap-2">
        <button v-for="s in (['CRITICAL', 'WARNING', 'INFO'] as const)" :key="s" class="panel flex min-w-32 flex-1 items-center gap-3 px-4 py-3 text-start" :class="sev === s && 'border-forest ring-1 ring-forest'" @click="sev = sev === s ? '' : s">
          <StatusBadge kind="severity" :value="s" size="md" />
          <span class="num ms-auto text-[24px] font-semibold">{{ counts[s] }}</span>
        </button>
      </div>
      <div class="flex flex-wrap gap-2">
        <select v-model="status" class="input w-auto" :aria-label="t('field.status')">
          <option value="OPEN">{{ t('status.OPEN') }}</option>
          <option value="RESOLVED">{{ t('status.RESOLVED') }}</option>
          <option value="">{{ t('common.all') }}</option>
        </select>
        <select v-model="type" class="input w-auto" :aria-label="t('alerts.type')">
          <option value="">{{ t('alerts.allTypes') }}</option>
          <option v-for="b in byType" :key="b.tp" :value="b.tp">{{ t(`alertType.${b.tp}`) }} ({{ b.n }})</option>
        </select>
        <span class="num ms-auto self-center text-[13px] text-ink-3">{{ t('alerts.count', { n: list.length }) }}</span>
      </div>

      <ul class="space-y-2">
        <li v-for="a in list" :key="a.id" class="panel flex flex-wrap items-start gap-3 p-3.5" :class="a.status === 'OPEN' && a.severity === 'CRITICAL' && 'border-s-4 border-s-crit'">
          <div class="flex w-28 shrink-0 flex-col gap-1">
            <StatusBadge kind="severity" :value="a.severity" />
            <StatusBadge kind="alert" :value="a.status" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-2">
              <span class="font-semibold">{{ t(`alertType.${a.type}`) }}</span>
              <RouterLink v-if="a.lotId" :to="`/lots/${a.lotId}`" class="code link text-[13px]">{{ a.lotId }}</RouterLink>
              <RouterLink v-else-if="a.productId" :to="`/products/${a.productId}`" class="code link text-[13px]">{{ a.productId }}</RouterLink>
              <span class="code ms-auto text-[12px] text-ink-3">{{ a.id }} · {{ f.dateTime(a.createdAt) }}</span>
            </div>
            <p class="mt-0.5 text-[13.5px] text-ink-2">{{ message(a) }}</p>
            <p class="mt-1 text-[13px]"><span class="font-medium text-forest">{{ t('alerts.action') }}:</span> {{ t(`alertAction.${a.type}`) }}</p>
            <p v-if="a.status === 'RESOLVED'" class="mt-1 text-[12.5px] text-ink-3">
              {{ a.resolution === 'AUTO' ? t('alerts.autoResolved') : t('alerts.resolvedBy', { op: a.resolvedBy ?? '' }) }} · <span class="code">{{ f.dateTime(a.resolvedAt) }}</span>
              <template v-if="a.note"> — {{ a.note }}</template>
            </p>
          </div>
          <button v-if="a.status === 'OPEN'" class="btn btn-secondary btn-sm" @click="startResolve(a)"><CheckCheck class="size-4" /> {{ t('alerts.resolve') }}</button>
        </li>
      </ul>
      <EmptyState v-if="!list.length" :icon="BellOff" :title="t('alerts.none')" />
    </div>

    <aside class="space-y-4 self-start lg:sticky lg:top-20">
      <form class="panel" @submit.prevent="saveCfg">
        <div class="panel-head"><h3 class="panel-title flex items-center gap-2"><Settings2 class="size-4 text-green" />{{ t('alerts.thresholds') }}</h3></div>
        <div class="panel-body grid gap-3">
          <div>
            <label class="label" for="th-c">{{ t('alerts.criticalDays') }}</label>
            <input id="th-c" v-model.number="cfg.expiryCriticalDays" type="number" min="0" class="input num" />
          </div>
          <div>
            <label class="label" for="th-w">{{ t('alerts.warningDays') }}</label>
            <input id="th-w" v-model.number="cfg.expiryWarningDays" type="number" min="1" class="input num" />
          </div>
          <div>
            <label class="label" for="th-q">{{ t('alerts.pendingHours') }}</label>
            <input id="th-q" v-model.number="cfg.pendingQcMaxHours" type="number" min="1" class="input num" />
          </div>
          <button class="btn btn-primary" type="submit">{{ t('alerts.apply') }}</button>
        </div>
      </form>
      <div class="panel p-4 text-[13px] text-ink-2">
        <div class="mb-1.5 flex items-center gap-2 font-medium text-ink"><Cpu class="size-4 text-green" />{{ t('alerts.engineTitle') }}</div>
        <p>{{ t('alerts.engineText') }}</p>
        <ul class="mt-2 space-y-1">
          <li v-for="tp in TYPES" :key="tp" class="flex gap-2"><span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-forest" /><span><b class="font-medium text-ink">{{ t(`alertType.${tp}`) }}</b> — {{ t(`alertRule.${tp}`, { c: wh.settings.expiryCriticalDays, w: wh.settings.expiryWarningDays, h: wh.settings.pendingQcMaxHours }) }}</span></li>
        </ul>
      </div>
    </aside>
  </div>

  <UiModal :open="!!resolving" :title="t('alerts.resolveTitle')" size="sm" @close="resolving = null">
    <p v-if="resolving" class="mb-3 text-[13.5px]"><b>{{ t(`alertType.${resolving.type}`) }}</b> — {{ message(resolving) }}</p>
    <label class="label" for="al-note">{{ t('alerts.note') }}</label>
    <textarea id="al-note" v-model="note" rows="3" class="input" :placeholder="t('alerts.notePh')" />
    <p class="hint">{{ t('alerts.resolveHint', { op: ui.operatorId }) }}</p>
    <template #footer>
      <button class="btn btn-secondary" @click="resolving = null">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" @click="resolve"><CheckCheck class="size-4" /> {{ t('alerts.resolve') }}</button>
    </template>
  </UiModal>
</template>
