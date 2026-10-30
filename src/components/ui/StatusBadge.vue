<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** One badge for every status family: qc, stock, severity, expiry, alert, event. */
const props = defineProps<{ kind: 'qc' | 'stock' | 'severity' | 'expiry' | 'alert' | 'event' | 'count'; value: string; size?: 'sm' | 'md' }>()
const { t } = useI18n()

const STYLES: Record<string, string> = {
  APPROVED: 'bg-green-100 text-green-700',
  PENDING_QC: 'text-[#8a4b00] border border-[#e2b26b] [background:var(--tape)]',
  REJECTED: 'bg-crit-100 text-crit',
  EXPIRED: 'bg-[#3b1d1a] text-white',
  IN_STOCK: 'bg-green-50 text-green-700',
  STAGED: 'bg-[#efe9f7] text-[#5b3f86]',
  CONSUMED: 'bg-canvas text-ink-2',
  DISPATCHED: 'bg-info-50 text-info',
  SCRAPPED: 'bg-canvas text-ink-3 line-through',
  RETURNED: 'bg-canvas text-ink-2',
  CRITICAL: 'bg-crit text-white',
  WARNING: 'bg-warn-100 text-warn',
  INFO: 'bg-info-50 text-info',
  NONE: 'bg-canvas text-ink-3',
  OK: 'bg-green-50 text-green-700',
  OPEN: 'bg-warn-100 text-warn',
  RESOLVED: 'bg-green-50 text-green-700',
  COMPLETED: 'bg-green-50 text-green-700',
  BLOCKED: 'bg-crit text-white',
  MATCH: 'bg-green-50 text-green-700',
  DISCREPANCY: 'bg-crit-100 text-crit',
  ADJUSTED: 'bg-info-50 text-info',
}
const cls = computed(() => STYLES[props.value] ?? 'bg-canvas text-ink-2')
const label = computed(() => {
  if (props.kind === 'expiry') return t(`expiry.${props.value}`)
  if (props.kind === 'severity') return t(`severity.${props.value}`)
  if (props.kind === 'alert' || props.kind === 'event' || props.kind === 'count') return t(`status.${props.value}`)
  return t(`${props.kind}.${props.value}`)
})
</script>

<template>
  <span class="chip" :class="[cls, size === 'md' && 'px-2 py-1 text-[13px]']">
    {{ label }}
  </span>
</template>
