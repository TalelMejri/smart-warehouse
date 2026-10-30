<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>()
</script>

<template>
  <div class="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div class="min-w-0 max-w-3xl">
      <h2 class="text-[22px] leading-tight font-semibold tracking-tight text-ink sm:text-[26px]">{{ title }}</h2>
      <p v-if="subtitle" class="mt-1.5 text-[15px] text-ink-2">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.default" class="flex flex-wrap items-center gap-2"><slot /></div>
  </div>
</template>
