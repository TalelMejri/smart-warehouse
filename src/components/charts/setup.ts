import { Chart as ChartJS, ArcElement, BarElement, CategoryScale, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip } from 'chart.js'

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend, Filler)
ChartJS.defaults.font.family = "'IBM Plex Sans', 'IBM Plex Sans Arabic', system-ui, sans-serif"
ChartJS.defaults.font.size = 12
ChartJS.defaults.color = '#45524d'
ChartJS.defaults.borderColor = '#e6ebe9'

/** Categorical order (validated: lightness band, chroma, CVD separation, contrast). */
export const CATEGORICAL = ['#159568', '#3a74a8', '#c27c12', '#73559e']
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
