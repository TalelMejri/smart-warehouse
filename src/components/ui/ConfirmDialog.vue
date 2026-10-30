<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import UiModal from './UiModal.vue'

defineProps<{ open: boolean; title: string; message: string; confirmLabel?: string; danger?: boolean }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()
const { t } = useI18n()
</script>

<template>
  <UiModal :open="open" :title="title" size="sm" @close="emit('cancel')">
    <p class="text-sm text-ink-2">{{ message }}</p>
    <template #footer>
      <button class="btn btn-secondary" @click="emit('cancel')">{{ t('common.cancel') }}</button>
      <button class="btn" :class="danger ? 'btn-danger' : 'btn-primary'" @click="emit('confirm')">{{ confirmLabel ?? t('common.confirm') }}</button>
    </template>
  </UiModal>
</template>
