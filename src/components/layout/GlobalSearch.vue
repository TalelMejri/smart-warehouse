<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Search, Package, Boxes, MapPin } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'
import { useWarehouseStore } from '@/stores/warehouse'
import { SHELVES } from '@/data/layout'
import StatusBadge from '@/components/ui/StatusBadge.vue'

const { t } = useI18n()
const ui = useUiStore()
const wh = useWarehouseStore()
const router = useRouter()
const q = ref('')
const active = ref(0)
const input = ref<HTMLInputElement | null>(null)

interface Hit { kind: 'product' | 'lot' | 'shelf'; id: string; title: string; sub: string; qc?: string; to: string }

const hits = computed<Hit[]>(() => {
  const s = q.value.trim().toLowerCase()
  if (!s) return []
  const out: Hit[] = []
  for (const p of wh.products) if (p.id.toLowerCase().includes(s) || p.name.toLowerCase().includes(s)) out.push({ kind: 'product', id: p.id, title: p.name, sub: p.id, to: `/products/${p.id}` })
  for (const l of wh.lots) {
    const p = wh.product(l.productId)
    if (l.id.toLowerCase().includes(s) || (p && p.name.toLowerCase().includes(s) && l.stockStatus === 'IN_STOCK'))
      out.push({ kind: 'lot', id: l.id, title: p?.name ?? l.productId, sub: wh.location(l) ?? t('common.noLocation'), qc: l.qcStatus, to: `/lots/${l.id}` })
  }
  for (const sh of SHELVES) if (sh.id.toLowerCase().includes(s)) out.push({ kind: 'shelf', id: sh.id, title: t(`zone.${sh.zone}`), sub: sh.id, to: `/map?focus=${sh.id}` })
  return out.slice(0, 12)
})

watch(q, () => (active.value = 0))
watch(
  () => ui.searchOpen,
  async (o) => {
    if (o) {
      q.value = ''
      await nextTick()
      input.value?.focus()
    }
  },
)
function go(h?: Hit) {
  if (!h) return
  ui.searchOpen = false
  router.push(h.to)
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') (active.value = Math.min(active.value + 1, hits.value.length - 1)), e.preventDefault()
  else if (e.key === 'ArrowUp') (active.value = Math.max(active.value - 1, 0)), e.preventDefault()
  else if (e.key === 'Enter') go(hits.value[active.value])
  else if (e.key === 'Escape') ui.searchOpen = false
}
const ICON = { product: Boxes, lot: Package, shelf: MapPin }
</script>

<template>
  <Teleport to="body">
    <div v-if="ui.searchOpen" class="fixed inset-0 z-[65] flex items-start justify-center bg-ink/45 p-3 pt-[10vh]" @mousedown.self="ui.searchOpen = false">
      <div class="w-full max-w-xl animate-slide-in overflow-hidden rounded-lg bg-white shadow-2xl" role="dialog" aria-modal="true" :aria-label="t('search.open')">
        <div class="flex items-center gap-3 border-b border-line px-4">
          <Search class="size-5 text-ink-3" />
          <input ref="input" v-model="q" class="h-14 flex-1 bg-transparent text-[15px] outline-none" :placeholder="t('search.placeholder')" @keydown="onKey" />
          <span class="kbd">Esc</span>
        </div>
        <ul class="max-h-[55vh] overflow-y-auto py-1">
          <li v-for="(h, i) in hits" :key="h.kind + h.id">
            <button class="flex w-full items-center gap-3 px-4 py-2.5 text-start" :class="i === active ? 'bg-green-50' : 'hover:bg-canvas'" @mouseenter="active = i" @click="go(h)">
              <component :is="ICON[h.kind]" class="size-4 shrink-0 text-ink-3" />
              <span class="code w-28 shrink-0 text-[13px] font-medium">{{ h.id }}</span>
              <span class="min-w-0 flex-1 truncate text-sm">{{ h.title }}</span>
              <StatusBadge v-if="h.qc" kind="qc" :value="h.qc" />
              <span class="code shrink-0 text-[12px] text-ink-3 max-sm:hidden">{{ h.kind === 'lot' ? h.sub : '' }}</span>
            </button>
          </li>
        </ul>
        <p v-if="q && !hits.length" class="px-4 py-6 text-center text-sm text-ink-2">{{ t('search.none', { q }) }}</p>
        <p v-if="!q" class="px-4 py-4 text-[13px] text-ink-3">{{ t('search.help') }}</p>
      </div>
    </div>
  </Teleport>
</template>
