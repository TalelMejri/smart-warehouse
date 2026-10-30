<script setup lang="ts">
import './setup'
import { computed } from 'vue'
import { Bar, Doughnut, Line } from 'vue-chartjs'
import type { ChartData, ChartOptions } from 'chart.js'
import { useI18n } from 'vue-i18n'

const props = withDefaults(
  defineProps<{
    type: 'bar' | 'doughnut' | 'line'
    labels: string[]
    datasets: { label: string; data: number[]; color: string | string[] }[]
    horizontal?: boolean
    stacked?: boolean
    height?: number
    legend?: boolean
    summary: string
  }>(),
  { height: 240, legend: undefined },
)
const { locale } = useI18n()
const rtl = computed(() => locale.value === 'ar')

const data = computed(() => ({
  labels: props.labels,
  datasets: props.datasets.map((d) => ({
    label: d.label,
    data: d.data,
    backgroundColor: d.color,
    borderColor: props.type === 'doughnut' ? '#ffffff' : d.color,
    borderWidth: props.type === 'line' ? 2 : props.type === 'doughnut' ? 2 : 0,
    borderRadius: props.type === 'bar' ? 4 : 0,
    borderSkipped: props.type === 'bar' ? ('start' as const) : undefined,
    maxBarThickness: 34,
    pointRadius: props.type === 'line' ? 3 : undefined,
    pointHoverRadius: 6,
    tension: 0.25,
    fill: false,
  })),
}))

const showLegend = computed(() => props.legend ?? (props.datasets.length > 1 || props.type === 'doughnut'))

const options = computed(() => {
  const base = {
    responsive: true,
    maintainAspectRatio: false,
    locale: locale.value === 'ar' ? 'ar-TN-u-nu-latn' : locale.value,
    animation: { duration: 350 },
    plugins: {
      legend: { display: showLegend.value, position: 'bottom' as const, rtl: rtl.value, labels: { boxWidth: 10, boxHeight: 10, padding: 14, usePointStyle: true, pointStyle: 'rectRounded' } },
      tooltip: { rtl: rtl.value, backgroundColor: '#1d2723', padding: 10, cornerRadius: 4, boxPadding: 4 },
    },
  }
  if (props.type === 'doughnut') return { ...base, cutout: '64%' } as ChartOptions<'doughnut'>
  const idx = props.horizontal ? 'y' : 'x'
  return {
    ...base,
    indexAxis: idx,
    interaction: { mode: 'index', intersect: false },
    scales: {
      x: { stacked: props.stacked, reverse: rtl.value && !props.horizontal, grid: { display: props.horizontal, color: '#eef2f0' }, ticks: { precision: 0 }, border: { display: false } },
      y: { stacked: props.stacked, position: rtl.value && !props.horizontal ? 'right' : 'left', grid: { display: !props.horizontal, color: '#eef2f0' }, ticks: { precision: 0 }, border: { display: false }, beginAtZero: true },
    },
  } as ChartOptions<'bar'>
})
</script>

<template>
  <div :style="{ height: `${height}px` }" role="img" :aria-label="summary">
    <Bar v-if="type === 'bar'" :data="(data as ChartData<'bar'>)" :options="(options as ChartOptions<'bar'>)" />
    <Line v-else-if="type === 'line'" :data="(data as unknown as ChartData<'line'>)" :options="(options as unknown as ChartOptions<'line'>)" />
    <Doughnut v-else :data="(data as unknown as ChartData<'doughnut'>)" :options="(options as ChartOptions<'doughnut'>)" />
  </div>
</template>
