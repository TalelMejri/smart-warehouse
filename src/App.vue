<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AppShell from '@/components/layout/AppShell.vue'
import ToastStack from '@/components/layout/ToastStack.vue'
import DemoBar from '@/components/layout/DemoBar.vue'
import GlobalSearch from '@/components/layout/GlobalSearch.vue'
import { applyDocumentLocale, type AppLocale } from '@/i18n'
import { savePref } from '@/services/storage'

const route = useRoute()
const { t, locale } = useI18n()
const isLanding = computed(() => route.meta.layout === 'landing')

watch(locale, (l) => {
  applyDocumentLocale(l as AppLocale)
  savePref('locale', l)
})
watch(
  () => [route.meta.title, locale.value],
  () => {
    const title = route.meta.title ? t(route.meta.title as string) : ''
    document.title = title ? `${title} — Smart Warehouse` : 'Smart Warehouse — ' + t('landing.tagline')
  },
  { immediate: true },
)
</script>

<template>
  <RouterView v-if="isLanding" />
  <AppShell v-else>
    <RouterView v-slot="{ Component }">
      <component :is="Component" :key="route.path" />
    </RouterView>
  </AppShell>
  <GlobalSearch />
  <DemoBar />
  <ToastStack />
</template>
