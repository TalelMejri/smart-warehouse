<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight } from 'lucide-vue-next'
import type { AppLocale } from '@/i18n'
import { RATIONALE } from '@/content/rationale'
import PageHeader from '@/components/ui/PageHeader.vue'

const { t, locale } = useI18n()
const L = computed(() => locale.value as AppLocale)
const COLS = ['problem', 'mechanism', 'rule', 'validate', 'kpi'] as const
</script>

<template>
  <PageHeader :title="t('rationale.title')" :subtitle="t('rationale.subtitle')" />
  <div class="space-y-3">
    <article v-for="r in RATIONALE" :key="r.id" class="panel">
      <header class="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
        <h3 class="text-[15px] font-semibold">{{ r.text[L].feature }}</h3>
        <RouterLink :to="r.route" class="link ms-auto inline-flex items-center gap-1 text-[13px]">{{ t('rationale.try') }} <ArrowRight class="size-3.5 rtl:rotate-180" /></RouterLink>
      </header>
      <dl class="grid gap-x-5 gap-y-3 p-4 text-[13.5px] md:grid-cols-5">
        <div v-for="c in COLS" :key="c">
          <dt class="mb-0.5 text-[12px] font-medium" :class="c === 'problem' ? 'text-warn' : c === 'rule' ? 'text-forest' : 'text-ink-3'">{{ t(`rationale.col.${c}`) }}</dt>
          <dd class="text-ink-2">{{ r.text[L][c] }}</dd>
        </div>
      </dl>
    </article>
  </div>
</template>
