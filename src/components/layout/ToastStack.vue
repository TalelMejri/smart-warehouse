<script setup lang="ts">
import { CircleCheck, OctagonX, TriangleAlert, Info, X } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'
const ui = useUiStore()
const ICON = { success: CircleCheck, error: OctagonX, warning: TriangleAlert, info: Info }
const TONE = {
  success: 'border-green/40 [&_svg.lead]:text-green',
  error: 'border-crit/50 [&_svg.lead]:text-crit',
  warning: 'border-warn/50 [&_svg.lead]:text-warn',
  info: 'border-info/40 [&_svg.lead]:text-info',
}
</script>

<template>
  <div class="no-print pointer-events-none fixed inset-x-3 bottom-3 z-[70] flex flex-col items-end gap-2 sm:inset-x-auto sm:end-4 sm:bottom-4 sm:w-96" aria-live="polite">
    <div
      v-for="toast in ui.toasts"
      :key="toast.id"
      class="pointer-events-auto flex w-full animate-slide-in items-start gap-3 rounded-md border bg-white px-3.5 py-3 shadow-lg"
      :class="TONE[toast.kind]"
      :role="toast.kind === 'error' ? 'alert' : 'status'"
    >
      <component :is="ICON[toast.kind]" class="lead mt-0.5 size-5 shrink-0" />
      <div class="min-w-0 flex-1">
        <div class="text-sm font-medium text-ink">{{ toast.title }}</div>
        <div v-if="toast.detail" class="mt-0.5 text-[13px] text-ink-2">{{ toast.detail }}</div>
      </div>
      <button class="rounded-xs p-0.5 text-ink-3 hover:bg-canvas hover:text-ink" aria-label="×" @click="ui.dismiss(toast.id)"><X class="size-4" /></button>
    </div>
  </div>
</template>
