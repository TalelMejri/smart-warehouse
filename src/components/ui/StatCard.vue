<script setup lang="ts">
import type { Component } from 'vue'

defineProps<{ label: string; value: string | number; hint?: string; tone?: 'default' | 'warn' | 'crit' | 'good'; icon?: Component; to?: string }>()
</script>

<template>
  <component :is="to ? 'RouterLink' : 'div'" :to="to" class="panel group flex flex-col gap-1 px-4 py-3.5" :class="to && 'hover:border-green'">
    <div class="flex items-start gap-2 text-[13px] text-ink-2">
      <component :is="icon" v-if="icon" class="mt-px size-4 shrink-0" :class="{ 'text-warn': tone === 'warn', 'text-crit': tone === 'crit', 'text-green': tone === 'good' || !tone || tone === 'default' }" />
      <span class="leading-tight">{{ label }}</span>
    </div>
    <div class="num text-[26px] leading-8 font-semibold" :class="{ 'text-warn': tone === 'warn', 'text-crit': tone === 'crit' }">{{ value }}</div>
    <div v-if="hint" class="text-[12px] text-ink-3">{{ hint }}</div>
  </component>
</template>
