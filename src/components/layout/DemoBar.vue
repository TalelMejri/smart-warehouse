<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ChevronLeft, ChevronRight, X, RotateCcw, Check, Minus, Maximize2, Timer } from 'lucide-vue-next'
import { useDemoStore, DEMO_STEPS } from '@/stores/demo'

const { t } = useI18n()
const demo = useDemoStore()
const router = useRouter()
const route = useRoute()

const stepDone = computed(() => demo.isDone(demo.index))
const stepPartial = computed(() => demo.isPartial(demo.index))

function goStep(i: number) {
  demo.go(i)
  const s = DEMO_STEPS[demo.index]
  router.push({ path: s.path, query: s.query, hash: s.hash })
}
function finish() {
  demo.exit()
  router.push('/impact')
}
// Step 1 completes once the problem section has been shown.
watch(
  () => [demo.active, demo.index] as const,
  ([a, i]) => {
    if (a && i === 0) setTimeout(() => demo.signal('problemSeen'), 2500)
  },
  { immediate: true },
)
</script>

<template>
  <div v-if="demo.active" class="no-print fixed inset-x-2 bottom-2 z-50 sm:inset-x-auto sm:start-1/2 sm:w-[680px] sm:ltr:-translate-x-1/2 sm:rtl:translate-x-1/2" :class="route.meta.layout !== 'landing' && 'lg:start-[calc(50%+8rem)]'">
    <div v-if="demo.minimized" class="flex justify-end">
      <button class="btn btn-primary shadow-lg" @click="demo.minimized = false">
        <Maximize2 class="size-4" /> {{ t('demo.step', { n: demo.index + 1, total: DEMO_STEPS.length }) }}
      </button>
    </div>
    <div v-else class="overflow-hidden rounded-lg border border-forest/30 bg-white shadow-2xl">
      <div class="flex items-center gap-2 bg-forest px-4 py-2 text-white">
        <Timer class="size-4 text-white/80" />
        <span class="text-[13px] font-medium">{{ t('demo.title') }}</span>
        <span class="code text-[12px] text-white/70">{{ demo.completed }}/{{ DEMO_STEPS.length }}</span>
        <div class="ms-auto flex items-center gap-1">
          <button class="rounded-xs p-1 hover:bg-white/15" :title="t('demo.reset')" :aria-label="t('demo.reset')" @click="demo.reset(); goStep(0)"><RotateCcw class="size-4" /></button>
          <button class="rounded-xs p-1 hover:bg-white/15" :title="t('demo.minimize')" :aria-label="t('demo.minimize')" @click="demo.minimized = true"><Minus class="size-4" /></button>
          <button class="rounded-xs p-1 hover:bg-white/15" :title="t('demo.exit')" :aria-label="t('demo.exit')" @click="demo.exit()"><X class="size-4" /></button>
        </div>
      </div>
      <!-- progress rail -->
      <div class="flex gap-1 px-4 pt-3" role="list">
        <button
          v-for="(s, i) in DEMO_STEPS"
          :key="s.id"
          role="listitem"
          class="h-1.5 flex-1 rounded-full transition-colors"
          :class="demo.isDone(i) ? 'bg-green' : i === demo.index ? 'bg-forest/50' : demo.isPartial(i) ? 'bg-warn-500/60' : 'bg-line'"
          :title="t(`demo.steps.${s.id}.title`)"
          :aria-label="t(`demo.steps.${s.id}.title`)"
          @click="goStep(i)"
        />
      </div>
      <div class="flex items-start gap-3 px-4 pt-3 pb-3">
        <div class="flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold" :class="stepDone ? 'bg-green text-white' : 'bg-green-50 text-forest'">
          <Check v-if="stepDone" class="size-4" /><span v-else class="code">{{ demo.index + 1 }}</span>
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-[15px] font-semibold">{{ t(`demo.steps.${demo.step.id}.title`) }}</div>
          <p class="mt-0.5 text-[13.5px] text-ink-2">{{ t(`demo.steps.${demo.step.id}.text`) }}</p>
          <p class="mt-1 text-[12.5px] font-medium" :class="stepDone ? 'text-green-700' : stepPartial ? 'text-warn' : 'text-ink-3'">
            {{ stepDone ? t('demo.stepDone') : stepPartial ? t('demo.stepPartial') : t(`demo.steps.${demo.step.id}.todo`) }}
          </p>
        </div>
      </div>
      <div class="flex items-center gap-2 border-t border-line bg-canvas/60 px-4 py-2.5">
        <button class="btn btn-ghost btn-sm" :disabled="demo.index === 0" @click="goStep(demo.index - 1)"><ChevronLeft class="size-4 rtl:rotate-180" /> {{ t('common.previous') }}</button>
        <button class="btn btn-secondary btn-sm" @click="goStep(demo.index)">{{ t('demo.openStep') }}</button>
        <button v-if="demo.index < DEMO_STEPS.length - 1" class="btn btn-primary btn-sm ms-auto" @click="goStep(demo.index + 1)">{{ t('common.next') }} <ChevronRight class="size-4 rtl:rotate-180" /></button>
        <button v-else class="btn btn-green btn-sm ms-auto" @click="finish">{{ t('demo.finish') }}</button>
      </div>
    </div>
  </div>
</template>
