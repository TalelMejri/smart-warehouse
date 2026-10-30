<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Compass } from 'lucide-vue-next'
import EmptyState from '@/components/ui/EmptyState.vue'
const { t } = useI18n()
</script>

<template>
  <EmptyState :icon="Compass" :title="t('notFound.title')" :text="t('notFound.text')">
    <RouterLink to="/overview" class="btn btn-primary">{{ t('nav.overview') }}</RouterLink>
  </EmptyState>
</template>
