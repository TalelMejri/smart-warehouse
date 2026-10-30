<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'

const props = withDefaults(defineProps<{ open: boolean; title: string; size?: 'sm' | 'md' | 'lg' | 'xl' }>(), { size: 'md' })
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const panel = ref<HTMLElement | null>(null)

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
watch(
  () => props.open,
  async (o) => {
    if (o) {
      window.addEventListener('keydown', onKey)
      await nextTick()
      panel.value?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')?.focus()
    } else window.removeEventListener('keydown', onKey)
  },
  { immediate: true },
)
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[60] flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-4" @mousedown.self="emit('close')">
      <div
        ref="panel"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        class="flex max-h-[92dvh] w-full animate-slide-in flex-col overflow-hidden rounded-t-lg bg-white shadow-2xl sm:rounded-lg"
        :class="widths[size]"
      >
        <div class="flex items-center gap-3 border-b border-line px-5 py-3.5">
          <h2 class="text-base font-semibold">{{ title }}</h2>
          <button data-close class="btn btn-ghost ms-auto px-1.5 py-1" :aria-label="t('common.close')" @click="emit('close')"><X class="size-5" /></button>
        </div>
        <div class="overflow-y-auto px-5 py-4"><slot /></div>
        <div v-if="$slots.footer" class="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-canvas/50 px-5 py-3"><slot name="footer" /></div>
      </div>
    </div>
  </Teleport>
</template>
