<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  LayoutDashboard, Map, Boxes, ScanLine, ArrowRightLeft, FlaskConical, ShieldCheck, Bell, ScrollText, Gauge, GitCompareArrows,
  Lightbulb, Printer, Network, Menu, X, Search, Play, RotateCcw, House,
} from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'
import { useWarehouseStore } from '@/stores/warehouse'
import { useDemoStore } from '@/stores/demo'
import { useLabStore } from '@/stores/lab'
import { LOCALES } from '@/i18n'
import { OPERATORS } from '@/data/layout'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'

const { t, locale } = useI18n()
const ui = useUiStore()
const wh = useWarehouseStore()
const demo = useDemoStore()
const lab = useLabStore()
const route = useRoute()
const router = useRouter()
const confirmReset = ref(false)

const groups = computed(() => [
  { key: 'discover', items: [
    { to: '/', icon: House, label: t('nav.home') },
    { to: '/process', icon: GitCompareArrows, label: t('nav.process') },
    { to: '/rationale', icon: Lightbulb, label: t('nav.rationale') },
  ] },
  { key: 'explore', items: [
    { to: '/overview', icon: LayoutDashboard, label: t('nav.overview') },
    { to: '/map', icon: Map, label: t('nav.map') },
    { to: '/products', icon: Boxes, label: t('nav.products') },
    { to: '/scan', icon: ScanLine, label: t('nav.scan') },
  ] },
  { key: 'simulate', items: [
    { to: '/inventory', icon: ArrowRightLeft, label: t('nav.inventory') },
    { to: '/lab', icon: FlaskConical, label: t('nav.lab') },
  ] },
  { key: 'validate', items: [
    { to: '/quality', icon: ShieldCheck, label: t('nav.quality') },
    { to: '/alerts', icon: Bell, label: t('nav.alerts'), badge: wh.openAlerts.filter((a) => a.severity === 'CRITICAL').length },
    { to: '/audit', icon: ScrollText, label: t('nav.audit') },
    { to: '/integration', icon: Network, label: t('nav.integration') },
  ] },
  { key: 'measure', items: [
    { to: '/impact', icon: Gauge, label: t('nav.impact') },
    { to: '/labels', icon: Printer, label: t('nav.labels') },
  ] },
])

const isActive = (to: string) => (to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(to + '/') || (to === '/products' && route.path.startsWith('/lots/')))
const title = computed(() => (route.meta.title ? t(route.meta.title as string) : ''))
const operators = OPERATORS.filter((o) => o.role !== 'SYSTEM')

watch(() => route.fullPath, () => (ui.navOpen = false))

function onKey(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    ui.searchOpen = true
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

function startDemo() {
  demo.start()
  router.push({ path: '/', hash: '#problem' })
}
function doReset() {
  wh.resetAll()
  lab.resetAll()
  confirmReset.value = false
  ui.notify('success', t('ops.reset'))
}
</script>

<template>
  <div class="min-h-dvh lg:ps-64 print:ps-0">
    <!-- Sidebar -->
    <div v-if="ui.navOpen" class="fixed inset-0 z-30 bg-ink/40 lg:hidden" @click="ui.navOpen = false" />
    <aside
      class="no-print fixed inset-y-0 start-0 z-40 flex w-64 flex-col bg-forest text-white transition-transform lg:translate-x-0"
      :class="ui.navOpen ? 'translate-x-0' : 'max-lg:ltr:-translate-x-full max-lg:rtl:translate-x-full'"
      :aria-label="t('nav.main')"
    >
      <div class="flex items-center gap-3 px-5 pt-5 pb-4">
        <svg viewBox="0 0 32 32" class="size-9 shrink-0" aria-hidden="true">
          <rect width="32" height="32" rx="6" fill="#159568" />
          <path d="M6 14 16 7l10 7v11H6z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" />
          <rect x="11" y="17" width="4" height="4" fill="#0C513B" /><rect x="17" y="17" width="4" height="4" fill="#fff" />
          <rect x="11" y="22" width="4" height="3" fill="#fff" /><rect x="17" y="22" width="4" height="3" fill="#0C513B" />
        </svg>
        <div class="min-w-0">
          <div class="text-[15px] leading-5 font-semibold">Smart Warehouse</div>
          <div class="text-[12px] text-white/65">Industrial Technical Challenge</div>
        </div>
        <button class="ms-auto rounded-sm p-1 text-white/80 hover:bg-white/10 lg:hidden" :aria-label="t('common.close')" @click="ui.navOpen = false">
          <X class="size-5" />
        </button>
      </div>

      <nav class="flex-1 overflow-y-auto px-3 pb-4">
        <div v-for="(g, gi) in groups" :key="g.key" class="mt-3">
          <div class="flex items-center gap-2 px-2 pb-1 text-[12px] text-white/55">
            <span class="code text-white/40">{{ gi + 1 }}</span>{{ t(`nav.group.${g.key}`) }}
          </div>
          <RouterLink
            v-for="item in g.items"
            :key="item.to"
            :to="item.to"
            class="group relative flex items-center gap-3 rounded-sm px-2.5 py-2 text-[14px] text-white/85 hover:bg-white/8 hover:text-white"
            :class="isActive(item.to) && 'bg-white/12 font-medium text-white'"
          >
            <span v-if="isActive(item.to)" class="absolute inset-y-1.5 start-0 w-[3px] rounded-full bg-green" />
            <component :is="item.icon" class="size-[18px] shrink-0 opacity-90" />
            <span class="truncate">{{ item.label }}</span>
            <span v-if="'badge' in item && item.badge" class="code ms-auto rounded-xs bg-crit-500 px-1.5 text-[11px] font-semibold text-white">{{ item.badge }}</span>
          </RouterLink>
        </div>
      </nav>

      <div class="border-t border-white/10 px-4 py-3 text-[12px] text-white/60">
        <label class="mb-2 block sm:hidden" for="op-m">
          <span class="mb-1 block text-white/70">{{ t('shell.operator') }}</span>
          <select id="op-m" v-model="ui.operatorId" class="w-full rounded-sm border border-white/25 bg-forest-700 px-2 py-1.5 text-[13px] text-white">
            <option v-for="o in operators" :key="o.id" :value="o.id">{{ o.id }} ({{ t(`role.${o.role}`) }})</option>
          </select>
        </label>
        <p class="mb-2 leading-snug">{{ t('shell.prototypeNote') }}</p>
        <button class="inline-flex items-center gap-1.5 rounded-xs px-1.5 py-1 text-white/80 hover:bg-white/10 hover:text-white" @click="confirmReset = true">
          <RotateCcw class="size-3.5" /> {{ t('shell.masterReset') }}
        </button>
      </div>
    </aside>

    <!-- Top bar -->
    <header class="no-print sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-white/95 px-3 backdrop-blur sm:gap-3 sm:px-5">
      <button class="btn btn-ghost px-2 lg:hidden" :aria-label="t('nav.main')" @click="ui.navOpen = true"><Menu class="size-5" /></button>
      <h1 class="truncate text-[15px] font-semibold">{{ title }}</h1>
      <span class="demo-badge max-sm:hidden">{{ t('common.demoData') }}</span>

      <div class="ms-auto flex items-center gap-1.5 sm:gap-2">
        <button class="btn btn-secondary btn-sm gap-2 max-md:px-2" @click="ui.searchOpen = true">
          <Search class="size-4" />
          <span class="max-md:hidden">{{ t('search.open') }}</span>
          <span class="kbd max-md:hidden">Ctrl K</span>
        </button>
        <label class="sr-only" for="op">{{ t('shell.operator') }}</label>
        <select id="op" v-model="ui.operatorId" class="input w-auto py-1.5 text-[13px] max-sm:hidden" :title="t('shell.operatorHint')">
          <option v-for="o in operators" :key="o.id" :value="o.id">{{ o.id }} ({{ t(`role.${o.role}`) }})</option>
        </select>
        <label class="sr-only" for="lang">{{ t('shell.language') }}</label>
        <select id="lang" v-model="locale" class="input w-auto py-1.5 text-[13px] max-sm:max-w-[92px]">
          <option v-for="l in LOCALES" :key="l.code" :value="l.code">{{ l.label }}</option>
        </select>
        <button v-if="!demo.active" class="btn btn-primary btn-sm max-md:hidden" @click="startDemo"><Play class="size-4" /> {{ t('demo.startShort') }}</button>
      </div>
    </header>

    <main class="mx-auto w-full max-w-[1500px] px-3 py-5 sm:px-6 sm:py-6 print:p-0" :class="demo.active && 'pb-40'">
      <slot />
    </main>

    <ConfirmDialog
      :open="confirmReset"
      :title="t('shell.masterReset')"
      :message="t('shell.masterResetConfirm')"
      :confirm-label="t('shell.masterReset')"
      danger
      @cancel="confirmReset = false"
      @confirm="doReset"
    />
  </div>
</template>
