<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Search, Timer } from 'lucide-vue-next'
import { useWarehouseStore } from '@/stores/warehouse'
import { useLabStore } from '@/stores/lab'
import { useFormat } from '@/composables/useFormat'
import { expiryState } from '@/rules/stock'
import ScenarioShell from './ScenarioShell.vue'
import WarehouseMap from '@/components/map/WarehouseMap.vue'
import EventTimeline from '@/components/trace/EventTimeline.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'

/** Scenario E — Product search: find a lot, see its exact position, stock & quality, and its timeline. */
const { t } = useI18n()
const wh = useWarehouseStore()
const lab = useLabStore()
const f = useFormat()
const st = lab.get('E')
const q = ref('')
const started = ref<number | null>(null)
const elapsed = ref<number | null>(null)

const lot = computed(() => wh.lot(st.data.lot))
const product = computed(() => wh.product(lot.value?.productId))
const options = computed(() => {
  const s = q.value.trim().toLowerCase()
  if (s.length < 2) return []
  return wh.onHand.filter((l) => l.shelfId && `${l.id} ${l.productId} ${wh.product(l.productId)?.name}`.toLowerCase().includes(s)).slice(0, 6)
})
const steps = computed(() => [t('lab.E.s1'), t('lab.E.s2'), t('lab.E.s3'), t('lab.E.s4')])
const history = computed(() => (lot.value ? wh.lotHistory(lot.value.id) : []))

function onFocus() {
  if (started.value === null) started.value = performance.now()
}
function select(id: string) {
  st.data.lot = id
  st.step = 3
  if (started.value !== null) {
    elapsed.value = performance.now() - started.value
    wh.recordLocateTime(elapsed.value)
    started.value = null
  }
  q.value = ''
}
function finish() {
  st.step = 4
}
function reset() {
  lab.reset('E')
  elapsed.value = null
}
</script>

<template>
  <ScenarioShell id="E" :steps="steps" :current="Math.min(st.step, 3)" :done="st.step >= 4" @reset="reset">
    <p class="text-[13.5px] text-ink-2">{{ t('lab.E.intro') }}</p>
    <div class="relative max-w-md">
      <Search class="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
      <input v-model="q" class="input ps-9" :placeholder="t('lab.E.placeholder')" :aria-label="t('lab.E.placeholder')" @focus="onFocus" @keydown.enter="options[0] && select(options[0].id)" />
      <ul v-if="options.length" class="absolute inset-x-0 top-full z-20 mt-1 rounded-md border border-line bg-white py-1 shadow-xl">
        <li v-for="o in options" :key="o.id">
          <button class="flex w-full items-center gap-3 px-3 py-2 text-start hover:bg-green-50" @click="select(o.id)">
            <span class="code w-20 text-[13px] font-medium">{{ o.id }}</span>
            <span class="min-w-0 flex-1 truncate text-sm">{{ wh.product(o.productId)?.name }}</span>
            <span class="code text-[12px] text-ink-3">{{ wh.location(o) }}</span>
          </button>
        </li>
      </ul>
    </div>
    <p class="text-[12.5px] text-ink-3">{{ t('lab.E.tryHint') }}</p>

    <template v-if="lot && product">
      <div class="flex flex-wrap items-center gap-2 rounded-md border border-warn-500/50 bg-warn-50 px-3 py-2 text-[13.5px]">
        <Timer class="size-4 text-warn" />
        <span>{{ t('lab.E.located', { id: lot.id, loc: wh.location(lot) ?? '—' }) }}</span>
        <span v-if="elapsed" class="num ms-auto font-semibold">{{ t('lab.E.elapsed', { s: f.num(elapsed / 1000, 1) }) }}</span>
      </div>
      <div class="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <WarehouseMap compact :highlight="[`${lot.shelfId}#${lot.position}`, lot.shelfId!]" :selected-shelf="lot.shelfId" />
        <div class="space-y-3">
          <dl class="panel grid grid-cols-2 gap-x-4 gap-y-2 p-4 text-[13px]">
            <div class="col-span-2"><dt class="text-ink-3">{{ t('field.product') }}</dt><dd class="font-medium">{{ product.name }} <span class="code text-ink-3">{{ product.id }}</span></dd></div>
            <div><dt class="text-ink-3">{{ t('field.quantity') }}</dt><dd class="num font-semibold">{{ f.qty(lot.quantity, product) }}</dd></div>
            <div><dt class="text-ink-3">{{ t('field.shelfPosition') }}</dt><dd class="code font-semibold">{{ wh.location(lot) }}</dd></div>
            <div><dt class="text-ink-3">{{ t('field.qcStatus') }}</dt><dd><StatusBadge kind="qc" :value="lot.qcStatus" /></dd></div>
            <div><dt class="text-ink-3">{{ t('field.expiry') }}</dt><dd class="code">{{ f.date(lot.expiryDate) }} <StatusBadge v-if="lot.expiryDate" kind="expiry" :value="expiryState(lot, wh.today, wh.settings)" /></dd></div>
          </dl>
          <div class="flex flex-wrap gap-2">
            <RouterLink :to="`/lots/${lot.id}`" class="btn btn-secondary btn-sm" @click="finish">{{ t('map.openTrace') }}</RouterLink>
            <button class="btn btn-primary btn-sm" :disabled="st.step >= 4" @click="finish">{{ t('lab.E.btnTimeline') }}</button>
          </div>
        </div>
      </div>
      <div v-if="st.step >= 4" class="panel p-4">
        <h4 class="mb-3 font-semibold">{{ t('lot.history') }}</h4>
        <EventTimeline :events="history" :focus-lot="lot.id" compact />
      </div>
    </template>
  </ScenarioShell>
</template>
