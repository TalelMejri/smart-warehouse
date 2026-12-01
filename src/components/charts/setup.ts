import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js'

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend, Filler)
ChartJS.defaults.font.family = "'IBM Plex Sans', 'IBM Plex Sans Arabic', system-ui, sans-serif"
ChartJS.defaults.font.size = 12
ChartJS.defaults.color = '#45524d'
ChartJS.defaults.borderColor = '#e6ebe9'

/** Categorical order, validated per theme (lightness band, chroma, CVD separation, contrast vs the chart surface). */
export const CATEGORICAL_LIGHT = ['#2f5aa8', '#c27c12', '#159568', '#73559e']
export const CATEGORICAL_DARK = ['#6b9be0', '#c4842a', '#2fb07c', '#a98bd6']
export const categorical = (mode: 'light' | 'dark') => (mode === 'dark' ? CATEGORICAL_DARK : CATEGORICAL_LIGHT)
/** @deprecated use categorical(mode) */
export const CATEGORICAL = CATEGORICAL_LIGHT
/** Status colors are reserved for states and never reused as series colors. */
export const STATUS_COLOR = {
  APPROVED: '#159568',
  PENDING_QC: '#e5a33b',
  REJECTED: '#d92d20',
  EXPIRED: '#3b1d1a',
  NONE: '#b8c2be',
  OK: '#159568',
  WARNING: '#e5850f',
  CRITICAL: '#d92d20',
}
export const NEUTRAL = '#dfe5e2'
/** Status colors re-stepped for the dark surface (the light "expired" brown and neutral grey would vanish or glare). */
export const statusColor = (mode: 'light' | 'dark'): typeof STATUS_COLOR =>
  mode === 'dark' ? { ...STATUS_COLOR, EXPIRED: '#a0483e', NONE: '#4a5873' } : STATUS_COLOR
export const neutral = (mode: 'light' | 'dark') => (mode === 'dark' ? '#2f3c59' : NEUTRAL)
