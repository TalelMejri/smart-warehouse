<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { TriangleAlert, OctagonAlert, Truck, Factory, DoorOpen } from 'lucide-vue-next'
import type { Lot, ZoneCode } from '@/models/types'
import { SHELVES, zoneByCode, zoneOfShelf } from '@/data/layout'
import { useWarehouseStore } from '@/stores/warehouse'
import { placementIssues } from '@/rules/stock'

/**
 * Top-down digital map of the warehouse. Each rack row is drawn as a strip of bays
 * (shelf IDs like RM-Z01-S03); each bay holds pallet positions P1..Pn.
 */
const props = defineProps<{
  selectedShelf?: string | null
  selectedZone?: ZoneCode | null
  /** Shelf IDs or "SHELF#POS" keys to highlight (search result). */
  highlight?: string[]
  compact?: boolean
  /** When set, the map shows valid/invalid target positions for this lot. */
  moveLot?: Lot | null
  /** Render a single zone only (used in narrow side panels). */
  onlyZone?: ZoneCode | null
}>()
const emit = defineEmits<{ shelf: [id: string]; zone: [code: ZoneCode]; target: [shelf: string, position: number] }>()
const { t } = useI18n()
const wh = useWarehouseStore()

const ALL_COLUMNS: ZoneCode[][] = [['REC', 'INS', 'QCQ'], ['RM', 'SF'], ['FG', 'PCK', 'RET']]
const COLUMNS = computed(() => (props.onlyZone ? [[props.onlyZone]] : ALL_COLUMNS))

const zoneAlerts = computed(() => {
  const out: Record<string, { crit: number; warn: number }> = {}
  for (const a of wh.openAlerts) {
    const l = wh.lot(a.lotId)
    const z = zoneOfShelf(l?.shelfId ?? null)
    if (!z) continue
    out[z] ??= { crit: 0, warn: 0 }
    if (a.severity === 'CRITICAL') out[z].crit++
    else if (a.severity === 'WARNING') out[z].warn++
  }
  return out
})

const occ = computed(() => Object.fromEntries(wh.occupancy.zones.map((z) => [z.code, z])))

function racksOf(code: ZoneCode) {
  const z = zoneByCode(code)
  return Array.from({ length: z.racks }, (_, r) => SHELVES.filter((s) => s.zone === code && s.rack === r + 1))
}
const lotAt = (shelf: string, pos: number) => wh.occupancy.byShelf[shelf]?.find((l) => l.position === pos)
const short = (id: string) => id.replace('-2026-', '-')
const isHi = (shelf: string, pos?: number) => !!props.highlight?.some((h) => h === shelf || (pos !== undefined && h === `${shelf}#${pos}`))

function posClass(l: Lot | undefined) {
  if (!l) return 'border border-dashed border-line-strong bg-white/70 text-ink-3'
  if (l.stockStatus === 'STAGED') return 'bg-[#73559e] text-white'
  switch (l.qcStatus) {
    case 'APPROVED': return 'bg-green text-white'
    case 'PENDING_QC': return 'border border-[#d9a250] text-[#7a4300] [background:var(--tape)]'
    case 'REJECTED': return 'bg-crit-500 text-white'
    case 'EXPIRED': return 'bg-[#3b1d1a] text-white'
  }
}
function targetState(shelf: string, pos: number): 'ok' | 'bad' | null {
  if (!props.moveLot) return null
  const issues = placementIssues(props.moveLot, wh.product(props.moveLot.productId), shelf, pos, wh.lots, wh.today)
  return issues.length ? 'bad' : 'ok'
}
function clickPos(shelf: string, pos: number) {
  if (props.moveLot) {
    if (targetState(shelf, pos) === 'ok') emit('target', shelf, pos)
    return
  }
  emit('shelf', shelf)
}
const posTitle = (shelf: string, pos: number) => {
  const l = lotAt(shelf, pos)
  return l ? `${shelf}-P${pos} · ${l.id} · ${wh.product(l.productId)?.name} · ${t(`qc.${l.qcStatus}`)}` : `${shelf}-P${pos} · ${t('map.empty')}`
}
</script>

<template>
  <div class="@container/map relative rounded-lg border-2 border-ink/70 bg-[#f7f9f8] p-2 sm:p-3" :class="compact && 'text-[11px]'">
    <!-- building edge markers -->
    <div v-if="!onlyZone" class="pointer-events-none absolute -start-[2px] top-6 flex flex-col gap-6 max-md:hidden" aria-hidden="true">
      <span v-for="n in 2" :key="n" class="block h-10 w-[4px] bg-[#c27c12]" />
    </div>
    <div v-if="!onlyZone" class="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-[12px] text-ink-2" :class="compact && 'hidden sm:flex'">
      <span class="inline-flex items-center gap-1.5"><DoorOpen class="size-3.5 text-[#c27c12]" /> {{ t('map.docks') }}</span>
      <span class="inline-flex items-center gap-1.5"><Factory class="size-3.5 text-[#73559e]" /> {{ t('map.toProduction') }}</span>
      <span class="inline-flex items-center gap-1.5"><Truck class="size-3.5 text-forest" /> {{ t('map.toShipping') }}</span>
    </div>

    <div class="grid gap-2 sm:gap-3" :class="onlyZone ? '' : compact ? '@[520px]/map:grid-cols-[0.82fr_1.3fr_1.3fr]' : '@[700px]/map:grid-cols-[0.82fr_1.3fr_1.3fr]'">
      <div v-for="(col, ci) in COLUMNS" :key="ci" class="flex flex-col gap-2 sm:gap-3">
        <section
          v-for="code in col"
          :key="code"
          class="@container rounded-md border-2 bg-white transition-shadow"
          :class="selectedZone === code && 'ring-2 ring-offset-1 ring-ink/60'"
          :style="{ borderColor: zoneByCode(code).color, backgroundColor: `color-mix(in srgb, ${zoneByCode(code).color} 5%, white)` }"
        >
          <button
            class="flex w-full items-center gap-2 px-2.5 py-1.5 text-start text-white"
            :style="{ backgroundColor: zoneByCode(code).color }"
            :aria-label="`${t(`zone.${code}`)} — ${t('map.inspectZone')}`"
            @click="emit('zone', code)"
          >
            <span class="code rounded-xs bg-black/20 px-1 text-[11px] font-medium">{{ code }}</span>
            <span class="min-w-0 text-[13px] leading-tight font-semibold">{{ t(`zoneShort.${code}`) }}</span>
            <span class="ms-auto flex items-center gap-1.5">
              <span v-if="zoneAlerts[code]?.crit" class="inline-flex items-center gap-0.5 rounded-xs bg-white px-1 text-[11px] font-semibold text-crit"><OctagonAlert class="size-3" />{{ zoneAlerts[code].crit }}</span>
              <span v-if="zoneAlerts[code]?.warn" class="inline-flex items-center gap-0.5 rounded-xs bg-white px-1 text-[11px] font-semibold text-warn"><TriangleAlert class="size-3" />{{ zoneAlerts[code].warn }}</span>
              <span class="code text-[12px] text-white/90">{{ Math.round(occ[code]?.pct ?? 0) }}%</span>
            </span>
          </button>
          <!-- occupancy bar -->
          <div class="h-1 bg-black/5"><div class="h-1" :style="{ width: `${occ[code]?.pct ?? 0}%`, backgroundColor: zoneByCode(code).color }" /></div>

          <div class="flex flex-col gap-2 p-2">
            <div v-for="(rack, ri) in racksOf(code)" :key="ri" class="flex gap-1 overflow-x-auto">
              <div
                v-for="sh in rack"
                :key="sh.id"
                class="min-w-[46px] flex-1 rounded-sm border bg-white p-1 transition-colors"
                :class="[
                  selectedShelf === sh.id ? 'border-ink ring-2 ring-ink/70' : 'border-line hover:border-ink-3',
                  isHi(sh.id) && 'animate-pulse-ring border-warn-500 ring-2 ring-warn-500',
                ]"
              >
                <button class="code mb-0.5 block w-full truncate text-start text-[10px] leading-3 text-ink-3 hover:text-ink" :title="sh.id" @click="emit('shelf', sh.id)">
                  {{ compact ? sh.id.slice(-3) : sh.id.replace(`${code}-`, '') }}
                </button>
                <div class="grid gap-0.5">
                  <button
                    v-for="p in sh.positions"
                    :key="p"
                    class="code flex items-center justify-center overflow-hidden rounded-xs text-[10px] leading-none font-medium"
                    :style="{ height: compact ? '14px' : '22px' }"
                    :class="[
                      posClass(lotAt(sh.id, p)),
                      isHi(sh.id, p) && 'outline-2 outline-offset-1 outline-warn-500',
                      targetState(sh.id, p) === 'ok' && 'outline-2 outline-offset-0 outline-green ring-2 ring-green/40 cursor-copy',
                      targetState(sh.id, p) === 'bad' && 'opacity-35 cursor-not-allowed',
                    ]"
                    :title="posTitle(sh.id, p)"
                    :aria-label="posTitle(sh.id, p)"
                    @click="clickPos(sh.id, p)"
                  >
                    <span v-if="lotAt(sh.id, p) && !compact" class="truncate px-0.5">{{ short(lotAt(sh.id, p)!.productId) }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>

    <!-- legend -->
    <div v-if="!compact" class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[12px] text-ink-2">
      <span class="inline-flex items-center gap-1.5"><span class="size-3 rounded-xs bg-green" />{{ t('qc.APPROVED') }}</span>
      <span class="inline-flex items-center gap-1.5"><span class="size-3 rounded-xs border border-[#d9a250] [background:var(--tape)]" />{{ t('qc.PENDING_QC') }}</span>
      <span class="inline-flex items-center gap-1.5"><span class="size-3 rounded-xs bg-crit-500" />{{ t('qc.REJECTED') }}</span>
      <span class="inline-flex items-center gap-1.5"><span class="size-3 rounded-xs bg-[#3b1d1a]" />{{ t('qc.EXPIRED') }}</span>
      <span class="inline-flex items-center gap-1.5"><span class="size-3 rounded-xs bg-[#73559e]" />{{ t('stock.STAGED') }}</span>
      <span class="inline-flex items-center gap-1.5"><span class="size-3 rounded-xs border border-dashed border-line-strong bg-white" />{{ t('map.empty') }}</span>
      <span class="text-ink-3">{{ t('map.tapeNote') }}</span>
    </div>
  </div>
</template>
