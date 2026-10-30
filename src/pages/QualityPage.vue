<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ShieldCheck, ShieldX, ClipboardCheck, Warehouse, Undo2, Trash2, FlaskConical, Truck } from 'lucide-vue-next'
import type { Lot, ZoneCode } from '@/models/types'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import { zoneOfShelf } from '@/data/layout'
import { blockReasons, isOnHand, suggestLocation } from '@/rules/stock'
import { hoursSince } from '@/utils/date'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import QcDecisionDialog from '@/components/inventory/QcDecisionDialog.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const ui = useUiStore()
const ops = useOps()
const f = useFormat()
const route = useRoute()

const dialogLot = ref<string | null>(null)
const preset = ref<'APPROVED' | 'REJECTED'>('APPROVED')
const pending = computed(() => wh.onHand.filter((l) => l.qcStatus === 'PENDING_QC').sort((a, b) => a.receivedAt.localeCompare(b.receivedAt)))
const toPutAway = computed(() => wh.onHand.filter((l) => l.qcStatus === 'APPROVED' && ['REC', 'INS', 'QCQ'].includes(zoneOfShelf(l.shelfId) ?? '')))
const blocked = computed(() => wh.onHand.filter((l) => l.qcStatus === 'REJECTED' || l.qcStatus === 'EXPIRED'))
const decisions = computed(() => wh.events.filter((e) => e.type === 'QC_DECISION').slice(-10).reverse())
const finishedGate = computed(() => wh.onHand.filter((l) => wh.product(l.productId)?.category === 'FINISHED' && l.stockStatus === 'IN_STOCK').map((l) => ({ l, reasons: blockReasons(l, wh.product(l.productId), wh.today, 'DISPATCH') })))
const blockedAttempts = computed(() => wh.events.filter((e) => e.type === 'BLOCKED').length)

const RULES = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']

function open(id: string, d: 'APPROVED' | 'REJECTED' = 'APPROVED') {
  preset.value = d
  dialogLot.value = id
}
function inspect(l: Lot) {
  ops.report(wh.inspectLot(l.id, ui.operatorId))
}
const storageZone = (l: Lot): ZoneCode => {
  const c = wh.product(l.productId)?.category
  return c === 'FINISHED' ? 'FG' : c === 'SEMI_FINISHED' ? 'SF' : 'RM'
}
function putAway(l: Lot, zone: ZoneCode = storageZone(l)) {
  const pos = suggestLocation(l, wh.product(l.productId), zone, wh.lots, wh.today)
  if (!pos) return ui.notify('error', t('ops.noSpace', { zone }))
  ops.report(wh.moveLot(l.id, pos.shelf, pos.position, ui.operatorId))
}
function exit(l: Lot, type: 'RETURN_TO_SUPPLIER' | 'SCRAP') {
  ops.report(wh.exitStock({ lotId: l.id, quantity: l.quantity, type, reason: type === 'SCRAP' ? t('quality.scrapReason') : t('quality.returnReason') }, ui.operatorId))
}
onMounted(() => {
  const id = typeof route.query.lot === 'string' ? route.query.lot : null
  if (id && wh.lot(id)?.qcStatus === 'PENDING_QC') open(id)
})
</script>

<template>
  <PageHeader :title="t('quality.title')" :subtitle="t('quality.subtitle')">
    <RouterLink :to="{ path: '/lab', query: { s: 'A' } }" class="btn btn-primary"><FlaskConical class="size-4" /> {{ t('quality.runScenario') }}</RouterLink>
  </PageHeader>

  <section class="mb-4 grid gap-4 lg:grid-cols-[1fr_320px]">
    <div class="panel">
      <div class="panel-head"><h3 class="panel-title">{{ t('quality.rulesTitle') }}</h3><span class="text-[12.5px] text-ink-3">{{ t('quality.rulesNote') }}</span></div>
      <ol class="grid gap-x-6 gap-y-2 p-4 text-[13.5px] sm:grid-cols-2">
        <li v-for="(r, i) in RULES" :key="r" class="flex gap-2.5"><span class="code mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-forest text-[11px] text-white">{{ i + 1 }}</span>{{ t(`quality.rules.${r}`) }}</li>
      </ol>
    </div>
    <div class="panel grid grid-cols-2 gap-px overflow-hidden bg-line">
      <div class="bg-white p-4"><div class="text-[12.5px] text-ink-2">{{ t('quality.pending') }}</div><div class="num text-[26px] font-semibold text-warn">{{ pending.length }}</div></div>
      <div class="bg-white p-4"><div class="text-[12.5px] text-ink-2">{{ t('quality.blockedAttempts') }}</div><div class="num text-[26px] font-semibold text-crit">{{ blockedAttempts }}</div></div>
      <div class="bg-white p-4"><div class="text-[12.5px] text-ink-2">{{ t('quality.toPutAway') }}</div><div class="num text-[26px] font-semibold">{{ toPutAway.length }}</div></div>
      <div class="bg-white p-4"><div class="text-[12.5px] text-ink-2">{{ t('quality.blockedLots') }}</div><div class="num text-[26px] font-semibold">{{ blocked.length }}</div></div>
    </div>
  </section>

  <section class="panel mb-4">
    <div class="panel-head"><h3 class="panel-title">{{ t('quality.queue') }}</h3><span class="text-[12.5px] text-ink-3">{{ t('quality.queueNote', { h: wh.settings.pendingQcMaxHours }) }}</span></div>
    <div class="overflow-x-auto">
      <table v-if="pending.length" class="table min-w-[820px]">
        <thead><tr><th>{{ t('field.lot') }}</th><th>{{ t('field.product') }}</th><th>{{ t('field.location') }}</th><th class="text-end">{{ t('field.quantity') }}</th><th>{{ t('quality.waiting') }}</th><th /></tr></thead>
        <tbody>
          <tr v-for="l in pending" :key="l.id">
            <td><RouterLink :to="`/lots/${l.id}`" class="code link">{{ l.id }}</RouterLink></td>
            <td><div class="font-medium">{{ wh.product(l.productId)?.name }}</div><div class="text-[12px] text-ink-3">{{ t(`category.${wh.product(l.productId)?.category}`) }}</div></td>
            <td class="code text-[13px]">{{ wh.location(l) }}</td>
            <td class="num text-end">{{ f.qty(l.quantity, wh.product(l.productId)) }}</td>
            <td class="num" :class="hoursSince(l.receivedAt) > wh.settings.pendingQcMaxHours && 'font-semibold text-warn'">{{ t('common.hours', { n: Math.floor(hoursSince(l.receivedAt)) }) }}</td>
            <td class="text-end whitespace-nowrap">
              <button v-if="zoneOfShelf(l.shelfId) === 'REC'" class="btn btn-secondary btn-sm me-1.5" @click="inspect(l)"><ClipboardCheck class="size-3.5" /> {{ t('quality.inspect') }}</button>
              <button class="btn btn-green btn-sm me-1.5" @click="open(l.id, 'APPROVED')"><ShieldCheck class="size-3.5" /> {{ t('quality.approve') }}</button>
              <button class="btn btn-secondary btn-sm text-crit" @click="open(l.id, 'REJECTED')"><ShieldX class="size-3.5" /> {{ t('quality.reject') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
      <EmptyState v-else :icon="ShieldCheck" :title="t('quality.queueEmpty')" :text="t('quality.queueEmptyText')" />
    </div>
  </section>

  <div class="grid gap-4 xl:grid-cols-2">
    <section class="panel">
      <div class="panel-head"><h3 class="panel-title flex items-center gap-2"><Truck class="size-4 text-info" />{{ t('quality.dispatchGate') }}</h3><span class="text-[12.5px] text-ink-3">{{ t('quality.dispatchGateNote') }}</span></div>
      <ul class="divide-y divide-line">
        <li v-for="g in finishedGate" :key="g.l.id" class="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[13.5px]">
          <RouterLink :to="`/lots/${g.l.id}`" class="code link w-20">{{ g.l.id }}</RouterLink>
          <span class="min-w-[9rem] flex-1">{{ wh.product(g.l.productId)?.name }}</span>
          <StatusBadge kind="qc" :value="g.l.qcStatus" />
          <span v-if="g.reasons.length" class="chip bg-crit text-white">{{ t('gate.blockedShort') }}</span>
          <span v-else class="chip bg-green text-white">{{ t('gate.allowedShort') }}</span>
          <RouterLink :to="{ path: '/inventory', query: { tab: 'exit', lot: g.l.id } }" class="btn btn-ghost btn-sm">{{ t('quality.tryDispatch') }}</RouterLink>
        </li>
      </ul>
    </section>

    <section class="space-y-4">
      <div v-if="toPutAway.length" class="panel">
        <div class="panel-head"><h3 class="panel-title">{{ t('quality.toPutAway') }}</h3></div>
        <ul class="divide-y divide-line">
          <li v-for="l in toPutAway" :key="l.id" class="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[13.5px]">
            <RouterLink :to="`/lots/${l.id}`" class="code link w-20">{{ l.id }}</RouterLink>
            <span class="min-w-[9rem] flex-1">{{ wh.product(l.productId)?.name }}</span>
            <span class="code text-[12.5px] text-ink-3">{{ wh.location(l) }}</span>
            <button class="btn btn-secondary btn-sm" @click="putAway(l)"><Warehouse class="size-3.5" /> {{ t('quality.putAwayTo', { zone: t(`zone.${storageZone(l)}`) }) }}</button>
          </li>
        </ul>
      </div>
      <div class="panel">
        <div class="panel-head"><h3 class="panel-title">{{ t('quality.blockedLots') }}</h3></div>
        <ul class="divide-y divide-line">
          <li v-for="l in blocked" :key="l.id" class="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[13.5px]">
            <RouterLink :to="`/lots/${l.id}`" class="code link w-20">{{ l.id }}</RouterLink>
            <span class="min-w-[9rem] flex-1">{{ wh.product(l.productId)?.name }}</span>
            <StatusBadge kind="qc" :value="l.qcStatus" />
            <span class="code text-[12px] text-ink-3">{{ wh.location(l) ?? '—' }}</span>
            <button v-if="zoneOfShelf(l.shelfId) !== 'RET' && isOnHand(l)" class="btn btn-secondary btn-sm" @click="putAway(l, 'RET')"><Warehouse class="size-3.5" /> {{ t('quality.toReturns') }}</button>
            <button v-if="l.qcStatus === 'REJECTED'" class="btn btn-secondary btn-sm" @click="exit(l, 'RETURN_TO_SUPPLIER')"><Undo2 class="size-3.5" /> {{ t('exit.RETURN_TO_SUPPLIER') }}</button>
            <button class="btn btn-secondary btn-sm" @click="exit(l, 'SCRAP')"><Trash2 class="size-3.5" /> {{ t('exit.SCRAP') }}</button>
          </li>
          <li v-if="!blocked.length" class="px-4 py-5 text-center text-[13px] text-ink-3">{{ t('quality.noBlocked') }}</li>
        </ul>
      </div>
      <div class="panel">
        <div class="panel-head"><h3 class="panel-title">{{ t('quality.decisions') }}</h3></div>
        <ul class="divide-y divide-line">
          <li v-for="e in decisions" :key="e.id" class="flex flex-wrap items-center gap-2 px-4 py-2 text-[13px]">
            <RouterLink :to="`/lots/${e.lotId}`" class="code link w-20">{{ e.lotId }}</RouterLink>
            <StatusBadge kind="qc" :value="e.newValue ?? ''" />
            <span class="code text-ink-2">{{ e.operatorId }}</span>
            <span class="min-w-0 flex-1 truncate text-ink-3">{{ f.text(e.reason) }}</span>
            <span class="code text-[12px] text-ink-3">{{ f.dateTime(e.ts) }}</span>
          </li>
        </ul>
      </div>
    </section>
  </div>

  <QcDecisionDialog :open="!!dialogLot" :lot-id="dialogLot" :preset="preset" @close="dialogLot = null" @done="dialogLot = null" />
</template>
