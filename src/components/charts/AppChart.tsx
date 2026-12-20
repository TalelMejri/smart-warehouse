import './setup'
import { Bar, Doughnut, Line } from 'react-chartjs-2'
import type { ChartData, ChartOptions } from 'chart.js'
import { useI18n } from '@/i18n'
import { useTheme } from '@/stores/theme'

/** Chart colors come from the theme tokens (light / dark), read when the chart renders. */
function themeColors() {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback
  return { text: v('--chart-text', '#434d5f'), grid: v('--chart-grid', '#eceff4'), tooltip: v('--chart-tooltip', '#141c2b'), surface: v('--chart-surface', '#ffffff') }
}

export interface ChartDataset {
  label: string
  data: number[]
  color: string | string[]
}

export default function AppChart({
  type,
  labels,
  datasets,
  horizontal,
  stacked,
  height = 240,
  legend,
  summary,
}: {
  type: 'bar' | 'doughnut' | 'line'
  labels: string[]
  datasets: ChartDataset[]
  horizontal?: boolean
  stacked?: boolean
  height?: number
  legend?: boolean
  summary: string
}) {
  const { locale } = useI18n()
  const mode = useTheme((s) => s.mode)
  const rtl = locale === 'ar'
  const c = themeColors()

  const data = {
    labels,
    datasets: datasets.map((d) => ({
      label: d.label,
      data: d.data,
      backgroundColor: d.color,
      borderColor: type === 'doughnut' ? c.surface : d.color,
      borderWidth: type === 'line' ? 2 : type === 'doughnut' ? 2 : 0,
      borderRadius: type === 'bar' ? 4 : 0,
      borderSkipped: type === 'bar' ? ('start' as const) : undefined,
      maxBarThickness: 34,
      pointRadius: type === 'line' ? 3 : undefined,
      pointHoverRadius: 6,
      tension: 0.25,
      fill: false,
    })),
  }

  const showLegend = legend ?? (datasets.length > 1 || type === 'doughnut')
  const base = {
    responsive: true,
    maintainAspectRatio: false,
    locale: locale === 'ar' ? 'ar-TN-u-nu-latn' : locale,
    animation: { duration: 350 },
    plugins: {
      legend: { display: showLegend, position: 'bottom' as const, rtl, labels: { color: c.text, boxWidth: 10, boxHeight: 10, padding: 14, usePointStyle: true, pointStyle: 'rectRounded' as const } },
      tooltip: { rtl, backgroundColor: c.tooltip, padding: 10, cornerRadius: 4, boxPadding: 4 },
    },
  }
  const axisOptions = {
    ...base,
    indexAxis: horizontal ? ('y' as const) : ('x' as const),
    interaction: { mode: 'index' as const, intersect: false },
    scales: {
      x: { stacked, reverse: rtl && !horizontal, grid: { display: !!horizontal, color: c.grid }, ticks: { precision: 0, color: c.text }, border: { display: false } },
      y: { stacked, position: rtl && !horizontal ? ('right' as const) : ('left' as const), grid: { display: !horizontal, color: c.grid }, ticks: { precision: 0, color: c.text }, border: { display: false }, beginAtZero: true },
    },
  }

  return (
    <div key={mode} style={{ height: `${height}px` }} role="img" aria-label={summary}>
      {type === 'bar' ? (
        <Bar data={data as ChartData<'bar'>} options={axisOptions as ChartOptions<'bar'>} />
      ) : type === 'line' ? (
        <Line data={data as unknown as ChartData<'line'>} options={axisOptions as unknown as ChartOptions<'line'>} />
      ) : (
        <Doughnut data={data as unknown as ChartData<'doughnut'>} options={{ ...base, cutout: '64%' } as ChartOptions<'doughnut'>} />
      )}
    </div>
  )
}
