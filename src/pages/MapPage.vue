<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Search, X, Move, ScanLine, MapPin, CircleAlert } from 'lucide-vue-next'
import type { Lot, ZoneCode } from '@/models/types'
import { SHELF_MAP, SHELVES, zoneByCode } from '@/data/layout'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import { useDemoStore } from '@/stores/demo'
import { useOps } from '@/composables/useOps'
import { useFormat } from '@/composables/useFormat'
import { isOnHand } from '@/rules/stock'
import PageHeader from '@/components/ui/PageHeader.vue'
import WarehouseMap from '@/components/map/WarehouseMap.vue'
import LotCard from '@/components/map/LotCard.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import UiModal from '@/components/ui/UiModal.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

const { t } = useI18n()
const wh = useWarehouseStore()
const ui = useUiStore()
const demo = useDemoStore()
const ops = useOps()
const f = useFormat()
const route = useRoute()
const router = useRouter()

const selectedShelf = ref<string | null>(null)
const selectedZone = ref<ZoneCode | null>(null)
const highlight = ref<string[]>([])
const focusLabel = ref('')
const q = ref('')
const searchStart = ref<number | null>(null)
const moveLot = ref<Lot | null>(null)
const pendingTarget = ref<{ shelf: string; position: number } | null>(null)
const moveReason = ref('')

/* ---------------------------------------------------------------- search */
const results = computed(() => {
  const s = q.value.trim().toLowerCase()
  if (s.length < 2) return []
  const lots = wh.onHand.filter((l) => {
    const p = wh.product(l.productId)
    return l.id.toLowerCase().includes(s) || l.productId.toLowerCase().includes(s) || !!p?.name.toLowerCase().includes(s)
  })
  const shelves = SHELVES.filter((sh) => sh.id.toLowerCase().includes(s)).slice(0, 4)
  return [...lots.slice(0, 8).map((l) => ({ kind: 'lot' as const, id: l.id, lot: l })), ...shelves.map((sh) => ({ kind: 'shelf' as const, id: sh.id, lot: null }))]
})
function onSearchFocus() {
  if (searchStart.value === null) searchStart.value = performance.now()
}
function focusOn(target: string, measure = true) {
  const up = target.toUpperCase()
  const lot = wh.lot(up)
  const product = wh.product(up)
  if (lot) {
    if (!lot.shelfId) {
      highlight.value = []
      selectedShelf.value = null
      focusLabel.value = up
      ui.notify('warning', t('map.noLocationFor', { id: up }))
      return
    }
    highlight.value = [`${lot.shelfId}#${lot.position}`, lot.shelfId]
    selectedShelf.value = lot.shelfId
    focusLabel.value = up
  } else if (product) {
    const lots = wh.onHand.filter((l) => l.productId === up && l.shelfId)
    highlight.value = lots.flatMap((l) => [`${l.shelfId}#${l.position}`, l.shelfId!])
    selectedShelf.value = lots[0]?.shelfId ?? null
    focusLabel.value = up
  } else if (SHELF_MAP[up]) {
    highlight.value = [up]
    selectedShelf.value = up
    focusLabel.value = up
  } else return
  selectedZone.value = null
  if (measure && searchStart.value !== null) {
    wh.recordLocateTime(performance.now() - searchStart.value)
    searchStart.value = null
  }
  q.value = ''
  demo.signal('shelfOpened')
  requestAnimationFrame(() => document.getElementById('map-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
}
function clearFocus() {
  highlight.value = []
  focusLabel.value = ''
  router.replace({ query: {} })
}
watch(
  () => route.query.focus,
  (v) => typeof v === 'string' && v && focusOn(v, false),
)
onMounted(() => {
  if (typeof route.query.focus === 'string') focusOn(route.query.focus, false)
})

/* ------------------------------------------------------------ selection */
function onShelf(id: string) {
  selectedShelf.value = id
  selectedZone.value = null
  demo.signal('shelfOpened')
}
function onZone(code: ZoneCode) {
  selectedZone.value = code
  selectedShelf.value = null
  demo.signal('shelfOpened')
}
const shelf = computed(() => (selectedShelf.value ? SHELF_MAP[selectedShelf.value] : null))
const shelfLots = computed(() => (shelf.value ? Array.from({ length: shelf.value.positions }, (_, i) => wh.occupancy.byShelf[shelf.value!.id]?.find((l) => l.position === i + 1) ?? null) : []))
const freeCount = computed(() => shelfLots.value.filter((x) => !x).length)

const zone = computed(() => (selectedZone.value ? zoneByCode(selectedZone.value) : null))
const zoneLots = computed(() => (zone.value ? wh.onHand.filter((l) => l.shelfId && SHELF_MAP[l.shelfId].zone === zone.value!.code) : []))
const zoneOcc = computed(() => wh.occupancy.zones.find((z) => z.code === selectedZone.value))
const zoneAlerts = computed(() => wh.openAlerts.filter((a) => zoneLots.value.some((l) => l.id === a.lotId)))
const unlocated = computed(() => wh.lots.filter((l) => isOnHand(l) && !l.shelfId))

/* ----------------------------------------------------------------- move */
function startMove(l: Lot) {
  moveLot.value = l
  pendingTarget.value = null
  requestAnimationFrame(() => document.getElementById('map-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}
function onTarget(shelfId: string, position: number) {
  pendingTarget.value = { shelf: shelfId, position }
  moveReason.value = ''
}
function confirmMove() {
  if (!moveLot.value || !pendingTarget.value) return
  const r = ops.report(wh.moveLot(moveLot.value.id, pendingTarget.value.shelf, pendingTarget.value.position, ui.operatorId, moveReason.value))
  if (r.ok) {
    const id = moveLot.value.id
    moveLot.value = null
    pendingTarget.value = null
    focusOn(id, false)
  }
}
</script>

<template>
  <PageHeader :title="t('map.title')" :subtitle="t('map.subtitle')">
    <RouterLink to="/scan" class="btn btn-secondary"><ScanLine class="size-4" /> {{ t('nav.scan') }}</RouterLink>
  </PageHeader>

  <!-- search -->
  <div class="relative mb-4 max-w-xl">
    <Search class="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
    <input
      v-model="q"
      class="input ps-9"
      :placeholder="t('map.searchPlaceholder')"
      :aria-label="t('map.searchPlaceholder')"
      @focus="onSearchFocus"
      @keydown.enter="results[0] && focusOn(results[0].id)"
    />
    <ul v-if="results.length" class="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-md border border-line bg-white py-1 shadow-xl">
      <li v-for="r in results" :key="r.kind + r.id">
        <button class="flex w-full items-center gap-3 px-3 py-2 text-start hover:bg-green-50" @click="focusOn(r.id)">
          <MapPin class="size-4 text-ink-3" />
          <span class="code w-24 shrink-0 text-[13px] font-medium">{{ r.id }}</span>
          <span class="min-w-0 flex-1 truncate text-sm">{{ r.lot ? wh.product(r.lot.productId)?.name : t(`zone.${SHELF_MAP[r.id].zone}`) }}</span>
          <span v-if="r.lot" class="code text-[12px] text-ink-3">{{ wh.location(r.lot) ?? t('common.noLocation') }}</span>
        </button>
      </li>
    </ul>
  </div>

  <div v-if="focusLabel" class="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-warn-500/50 bg-warn-50 px-3 py-2 text-sm">
    <MapPin class="size-4 text-warn" />
    <span>{{ t('map.focused') }} <span class="code font-semibold">{{ focusLabel }}</span></span>
    <RouterLink v-if="wh.lot(focusLabel)" :to="`/lots/${focusLabel}`" class="link ms-2">{{ t('map.openTrace') }}</RouterLink>
    <button class="btn btn-ghost btn-sm ms-auto" @click="clearFocus"><X class="size-4" /> {{ t('common.clear') }}</button>
  </div>

  <div v-if="moveLot" class="sticky top-16 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-md border border-green bg-green-50 px-3 py-2.5 text-sm shadow-sm">
    <Move class="size-4 text-green-700" />
    <span>{{ t('map.moveMode', { id: moveLot.id }) }}</span>
    <button class="btn btn-secondary btn-sm ms-auto" @click="moveLot = null">{{ t('common.cancel') }}</button>
  </div>

  <div id="map-anchor" class="grid gap-4 xl:grid-cols-[1fr_360px]">
    <WarehouseMap
      :selected-shelf="selectedShelf"
      :selected-zone="selectedZone"
      :highlight="highlight"
      :move-lot="moveLot"
      @shelf="onShelf"
      @zone="onZone"
      @target="onTarget"
    />

    <!-- side panel -->
    <aside class="panel self-start xl:sticky xl:top-20">
      <template v-if="shelf">
        <div class="panel-head">
          <div>
            <div class="code text-[17px] font-semibold">{{ shelf.id }}</div>
            <div class="text-[13px] text-ink-2">{{ t(`zone.${shelf.zone}`) }}</div>
          </div>
          <button class="btn btn-ghost btn-sm" :aria-label="t('common.close')" @click="selectedShelf = null"><X class="size-4" /></button>
        </div>
        <div class="panel-body space-y-3">
          <dl class="grid grid-cols-3 gap-2 text-center">
            <div class="rounded-sm bg-canvas p-2"><dt class="text-[11.5px] text-ink-3">{{ t('map.positions') }}</dt><dd class="num font-semibold">{{ shelf.positions }}</dd></div>
            <div class="rounded-sm bg-canvas p-2"><dt class="text-[11.5px] text-ink-3">{{ t('map.occupied') }}</dt><dd class="num font-semibold">{{ shelf.positions - freeCount }}</dd></div>
            <div class="rounded-sm bg-canvas p-2"><dt class="text-[11.5px] text-ink-3">{{ t('map.available') }}</dt><dd class="num font-semibold text-green-700">{{ freeCount }}</dd></div>
          </dl>
          <template v-for="(l, i) in shelfLots" :key="i">
            <LotCard v-if="l" :lot="l" :position="i + 1">
              <RouterLink :to="`/lots/${l.id}`" class="btn btn-secondary btn-sm">{{ t('map.openTrace') }}</RouterLink>
              <button class="btn btn-secondary btn-sm" @click="startMove(l)"><Move class="size-3.5" /> {{ t('map.move') }}</button>
            </LotCard>
            <div v-else class="flex items-center gap-2 rounded-sm border border-dashed border-line-strong px-3 py-2.5 text-[13px] text-ink-3">
              <span class="code rounded-xs bg-canvas px-1.5 py-0.5 text-[11px]">P{{ i + 1 }}</span> {{ t('map.emptyPosition') }}
            </div>
          </template>
          <p class="text-[12px] text-ink-3">{{ t('map.accepts') }}: {{ zoneByCode(shelf.zone).categories.map((c) => t(`category.${c}`)).join(', ') }} — {{ zoneByCode(shelf.zone).qc.map((c) => t(`qc.${c}`)).join(', ') }}</p>
        </div>
      </template>

      <template v-else-if="zone">
        <div class="panel-head" :style="{ borderColor: zone.color }">
          <div>
            <div class="text-[16px] font-semibold">{{ t(`zone.${zone.code}`) }}</div>
            <div class="text-[13px] text-ink-2">{{ t(`zoneDesc.${zone.code}`) }}</div>
          </div>
          <button class="btn btn-ghost btn-sm" :aria-label="t('common.close')" @click="selectedZone = null"><X class="size-4" /></button>
        </div>
        <div class="panel-body space-y-3 text-[13.5px]">
          <div>
            <div class="mb-1 flex justify-between text-[12.5px] text-ink-2"><span>{{ t('map.occupancy') }}</span><span class="num">{{ zoneOcc?.used }}/{{ zoneOcc?.total }} · {{ f.pct(zoneOcc?.pct, 0) }}</span></div>
            <div class="h-2 rounded-full bg-canvas"><div class="h-2 rounded-full" :style="{ width: `${zoneOcc?.pct}%`, background: zone.color }" /></div>
          </div>
          <div class="rounded-sm bg-canvas p-2.5 text-[12.5px]">
            <div class="font-medium">{{ t('map.placementRule') }}</div>
            <div class="text-ink-2">{{ zone.categories.map((c) => t(`category.${c}`)).join(', ') }}</div>
            <div class="text-ink-2">{{ zone.qc.map((c) => t(`qc.${c}`)).join(', ') }}</div>
          </div>
          <div v-if="zoneAlerts.length" class="space-y-1.5">
            <div class="font-medium">{{ t('nav.alerts') }}</div>
            <RouterLink v-for="a in zoneAlerts" :key="a.id" to="/alerts" class="flex items-center gap-2 rounded-sm border border-line px-2 py-1.5 hover:border-ink-3">
              <StatusBadge kind="severity" :value="a.severity" />
              <span class="truncate text-[12.5px]">{{ t(`alertType.${a.type}`) }}</span>
              <span class="code ms-auto text-[12px] text-ink-3">{{ a.lotId }}</span>
            </RouterLink>
          </div>
          <div class="font-medium">{{ t('map.contents') }} <span class="num text-ink-3">({{ zoneLots.length }})</span></div>
          <ul class="divide-y divide-line rounded-sm border border-line">
            <li v-for="l in zoneLots" :key="l.id">
              <button class="flex w-full items-center gap-2 px-2.5 py-2 text-start hover:bg-canvas" @click="focusOn(l.id, false)">
                <span class="code w-20 shrink-0 text-[12.5px] font-medium">{{ l.id }}</span>
                <span class="min-w-0 flex-1 truncate text-[12.5px]">{{ wh.product(l.productId)?.name }}</span>
                <StatusBadge kind="qc" :value="l.qcStatus" />
              </button>
            </li>
            <li v-if="!zoneLots.length" class="px-3 py-3 text-center text-[12.5px] text-ink-3">{{ t('map.zoneEmpty') }}</li>
          </ul>
        </div>
      </template>

      <template v-else>
        <EmptyState :icon="MapPin" :title="t('map.selectTitle')" :text="t('map.selectText')" />
        <div v-if="unlocated.length" class="border-t border-line p-4">
          <div class="mb-2 flex items-center gap-2 text-[13.5px] font-medium text-warn"><CircleAlert class="size-4" /> {{ t('map.unlocated', { n: unlocated.length }) }}</div>
          <LotCard v-for="l in unlocated" :key="l.id" :lot="l">
            <p class="w-full text-[12px] text-ink-2">{{ f.text(l.note) }}</p>
            <button class="btn btn-primary btn-sm" @click="startMove(l)"><MapPin class="size-3.5" /> {{ t('map.assignLocation') }}</button>
          </LotCard>
        </div>
      </template>
    </aside>
  </div>

  <UiModal :open="!!pendingTarget" :title="t('map.confirmMove')" size="sm" @close="pendingTarget = null">
    <p v-if="moveLot && pendingTarget" class="text-sm">
      <span class="code font-semibold">{{ moveLot.id }}</span>:
      <span class="code">{{ wh.location(moveLot) ?? t('common.noLocation') }}</span> →
      <span class="code font-semibold text-green-700">{{ pendingTarget.shelf }}-P{{ pendingTarget.position }}</span>
    </p>
    <label class="label mt-3" for="mv-reason">{{ t('field.reasonOptional') }}</label>
    <input id="mv-reason" v-model="moveReason" class="input" :placeholder="t('map.reasonPlaceholder')" @keydown.enter="confirmMove" />
    <p class="hint">{{ t('map.moveAudit', { op: ui.operatorId }) }}</p>
    <template #footer>
      <button class="btn btn-secondary" @click="pendingTarget = null">{{ t('common.cancel') }}</button>
      <button class="btn btn-primary" @click="confirmMove"><Move class="size-4" /> {{ t('map.confirmMove') }}</button>
    </template>
  </UiModal>
</template>
