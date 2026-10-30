<script setup lang="ts">
import { OctagonX, CircleCheck, TriangleAlert } from 'lucide-vue-next'

/** Large, unmistakable outcome panel for gate checks (QC gate, FIFO, expiry). */
defineProps<{ tone: 'blocked' | 'approved' | 'warning'; title: string; text?: string; rows?: { label: string; value: string; code?: boolean }[] }>()
</script>

<template>
  <div
    class="animate-slide-in overflow-hidden rounded-md border-2"
    :class="{ 'border-crit bg-crit-50': tone === 'blocked', 'border-green bg-green-50': tone === 'approved', 'border-warn-500 bg-warn-50': tone === 'warning' }"
    :role="tone === 'blocked' ? 'alert' : 'status'"
  >
    <div class="flex items-center gap-3 px-4 py-3 text-white" :class="{ 'bg-crit': tone === 'blocked', 'bg-green': tone === 'approved', 'bg-warn': tone === 'warning' }">
      <component :is="tone === 'blocked' ? OctagonX : tone === 'approved' ? CircleCheck : TriangleAlert" class="size-7 shrink-0" />
      <div class="text-[19px] leading-tight font-bold tracking-tight">{{ title }}</div>
    </div>
    <div class="space-y-2 px-4 py-3">
      <p v-if="text" class="text-[14px] font-medium" :class="{ 'text-crit': tone === 'blocked', 'text-green-700': tone === 'approved', 'text-warn': tone === 'warning' }">{{ text }}</p>
      <dl v-if="rows?.length" class="grid grid-cols-[minmax(120px,auto)_1fr] gap-x-4 gap-y-1 text-[13.5px]">
        <template v-for="r in rows" :key="r.label">
          <dt class="text-ink-2">{{ r.label }}</dt>
          <dd :class="r.code ? 'code font-semibold' : 'font-medium'">{{ r.value }}</dd>
        </template>
      </dl>
      <slot />
    </div>
  </div>
</template>
