<script setup lang="ts">
import type { Component } from 'vue'
defineProps<{ tabs: { id: string; label: string; icon?: Component; count?: number }[] }>()
const model = defineModel<string>({ required: true })
</script>

<template>
  <div class="-mx-1 mb-4 flex gap-1 overflow-x-auto border-b border-line px-1" role="tablist">
    <button
      v-for="tab in tabs"
      :key="tab.id"
      role="tab"
      :aria-selected="model === tab.id"
      class="relative -mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors"
      :class="model === tab.id ? 'border-forest text-forest' : 'border-transparent text-ink-2 hover:text-ink'"
      @click="model = tab.id"
    >
      <component :is="tab.icon" v-if="tab.icon" class="size-4" />
      {{ tab.label }}
      <span v-if="tab.count !== undefined" class="code rounded-xs bg-canvas px-1.5 text-[11px] text-ink-2">{{ tab.count }}</span>
    </button>
  </div>
</template>
