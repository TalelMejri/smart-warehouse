<script setup lang="ts">
import { ref, watchEffect } from 'vue'
import { qrSvg } from '@/services/qr'

const props = withDefaults(defineProps<{ value: string; size?: number; label?: string }>(), { size: 160 })
const svg = ref('')
watchEffect(async () => {
  try {
    svg.value = await qrSvg(props.value)
  } catch {
    svg.value = ''
  }
})
</script>

<template>
  <figure class="inline-flex flex-col items-center">
    <div class="rounded-sm bg-white p-1 [&_svg]:h-full [&_svg]:w-full" :style="{ width: `${size}px`, height: `${size}px` }" role="img" :aria-label="label ?? value" v-html="svg" />
    <figcaption v-if="label" class="code mt-1 text-[12px] text-ink-2">{{ label }}</figcaption>
  </figure>
</template>
