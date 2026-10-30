<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { RotateCcw, Check, CircleDot } from 'lucide-vue-next'
import { useLabStore } from '@/stores/lab'
import { useWarehouseStore } from '@/stores/warehouse'
import { useUiStore } from '@/stores/ui'
import PageHeader from '@/components/ui/PageHeader.vue'
import ConfirmDialog from '@/components/ui/ConfirmDialog.vue'
import ScenarioA from '@/components/lab/ScenarioA.vue'
import ScenarioB from '@/components/lab/ScenarioB.vue'
import ScenarioC from '@/components/lab/ScenarioC.vue'
import ScenarioD from '@/components/lab/ScenarioD.vue'
import ScenarioE from '@/components/lab/ScenarioE.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const lab = useLabStore()
const wh = useWarehouseStore()
const ui = useUiStore()
const IDS = ['A', 'B', 'C', 'D', 'E'] as const
const FINAL: Record<string, number> = { A: 4, B: 3, C: 4, D: 4, E: 4 }
const COMPONENTS = { A: ScenarioA, B: ScenarioB, C: ScenarioC, D: ScenarioD, E: ScenarioE }
const active = ref<(typeof IDS)[number]>(IDS.includes(route.query.s as never) ? (route.query.s as (typeof IDS)[number]) : 'A')
watch(active, (s) => router.replace({ query: { s } }))
watch(() => route.query.s, (s) => IDS.includes(s as never) && (active.value = s as (typeof IDS)[number]))
const status = (id: string) => {
  const s = lab.scenarios[id]
  if (!s || s.step === 0) return 'todo'
  return s.step >= FINAL[id] ? 'done' : 'progress'
}
const completed = computed(() => IDS.filter((i) => status(i) === 'done').length)
const confirm = ref(false)
function masterReset() {
  wh.resetAll()
  lab.resetAll()
  confirm.value = false
  ui.notify('success', t('ops.reset'))
}
</script>

<template>
  <PageHeader :title="t('lab.title')" :subtitle="t('lab.subtitle')">
    <span class="num text-[13px] text-ink-2">{{ t('lab.completed', { n: completed, total: IDS.length }) }}</span>
    <button class="btn btn-secondary" @click="confirm = true"><RotateCcw class="size-4" /> {{ t('shell.masterReset') }}</button>
  </PageHeader>

  <nav class="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5" :aria-label="t('lab.scenarios')">
    <button
      v-for="id in IDS"
      :key="id"
      class="panel flex items-start gap-3 p-3 text-start transition-colors"
      :class="active === id ? 'border-forest bg-green-50/60 ring-1 ring-forest' : 'hover:border-ink-3'"
      :aria-current="active === id"
      @click="active = id"
    >
      <span class="code flex size-8 shrink-0 items-center justify-center rounded-sm text-[15px] font-semibold" :class="active === id ? 'bg-forest text-white' : 'bg-canvas text-ink'">{{ id }}</span>
      <span class="min-w-0">
        <span class="block text-[13.5px] leading-snug font-medium">{{ t(`lab.${id}.short`) }}</span>
        <span class="mt-0.5 inline-flex items-center gap-1 text-[12px]" :class="status(id) === 'done' ? 'text-green-700' : status(id) === 'progress' ? 'text-warn' : 'text-ink-3'">
          <Check v-if="status(id) === 'done'" class="size-3.5" /><CircleDot v-else class="size-3" />{{ t(`lab.status.${status(id)}`) }}
        </span>
      </span>
    </button>
  </nav>

  <component :is="COMPONENTS[active]" :key="active" />

  <ConfirmDialog :open="confirm" :title="t('shell.masterReset')" :message="t('shell.masterResetConfirm')" :confirm-label="t('shell.masterReset')" danger @cancel="confirm = false" @confirm="masterReset" />
</template>
