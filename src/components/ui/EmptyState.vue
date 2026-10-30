<script setup lang="ts">
import type { Component } from 'vue'
import { Inbox } from 'lucide-vue-next'
defineProps<{ title: string; text?: string; icon?: Component }>()
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
    <component :is="icon ?? Inbox" class="size-8 text-ink-3" />
    <div class="font-medium text-ink">{{ title }}</div>
    <p v-if="text" class="max-w-md text-sm text-ink-2">{{ text }}</p>
    <div v-if="$slots.default" class="mt-2"><slot /></div>
  </div>
</template>
