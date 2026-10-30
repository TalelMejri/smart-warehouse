<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Check, RotateCcw, Lightbulb } from 'lucide-vue-next'

defineProps<{ id: string; steps: string[]; current: number; done: boolean }>()
const emit = defineEmits<{ reset: [] }>()
const { t } = useI18n()
</script>

<template>
  <article class="panel">
    <header class="flex flex-wrap items-start gap-3 border-b border-line px-5 py-4">
      <span class="code flex size-10 shrink-0 items-center justify-center rounded-md bg-forest text-[18px] font-semibold text-white">{{ id }}</span>
      <div class="min-w-0 flex-1">
        <h3 class="text-[18px] leading-tight font-semibold">{{ t(`lab.${id}.title`) }}</h3>
        <p class="mt-0.5 text-[13.5px] text-ink-2">{{ t(`lab.${id}.goal`) }}</p>
      </div>
      <button class="btn btn-secondary btn-sm" @click="emit('reset')"><RotateCcw class="size-3.5" /> {{ t('lab.resetScenario') }}</button>
    </header>

    <div class="grid gap-5 p-5 lg:grid-cols-[230px_1fr]">
      <ol class="space-y-0" :aria-label="t('lab.steps')">
        <li v-for="(s, i) in steps" :key="i" class="relative flex gap-3 pb-4 last:pb-0">
          <span v-if="i < steps.length - 1" class="absolute start-[11px] top-6 bottom-0 w-px" :class="i < current ? 'bg-green' : 'bg-line-strong'" />
          <span class="relative z-[1] flex size-6 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold"
            :class="i < current || (done && i === current) ? 'bg-green text-white' : i === current ? 'bg-forest text-white ring-4 ring-green-100' : 'border border-line-strong bg-white text-ink-3'">
            <Check v-if="i < current || (done && i === current)" class="size-3.5" /><span v-else class="code">{{ i + 1 }}</span>
          </span>
          <span class="pt-0.5 text-[13.5px]" :class="i === current && !done ? 'font-semibold text-ink' : i < current ? 'text-ink-2' : 'text-ink-3'">{{ s }}</span>
        </li>
      </ol>
      <div class="min-w-0 space-y-4"><slot /></div>
    </div>

    <footer v-if="done" class="border-t border-line bg-green-50/60 px-5 py-4">
      <div class="mb-1 flex items-center gap-2 text-[14px] font-semibold text-forest"><Lightbulb class="size-4" />{{ t('lab.demonstrates') }}</div>
      <p class="max-w-3xl text-[13.5px] text-ink-2">{{ t(`lab.${id}.explain`) }}</p>
      <p class="mt-1.5 text-[12.5px] text-ink-3">{{ t(`lab.${id}.kpi`) }}</p>
    </footer>
  </article>
</template>
