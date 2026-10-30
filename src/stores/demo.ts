/**
 * Guided jury demonstration: 8 steps, progress tracking, auto-completion signals
 * emitted by the pages (shelf opened, QR resolved, dispatch blocked/approved, ...).
 */
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { loadPref, savePref } from '@/services/storage'

export type DemoSignal =
  | 'problemSeen'
  | 'shelfOpened'
  | 'scanResolved'
  | 'qcBlocked'
  | 'qcDispatchApproved'
  | 'fifoWarning'
  | 'fifoResolved'
  | 'alertsReviewed'
  | 'stageOpened'
  | 'impactViewed'

export interface DemoStep {
  id: string
  path: string
  query?: Record<string, string>
  hash?: string
  /** Signals that complete the step. */
  done: DemoSignal[]
  /** Signals that show partial progress. */
  partial?: DemoSignal[]
}

export const DEMO_STEPS: DemoStep[] = [
  { id: 'problem', path: '/', hash: '#problem', done: ['problemSeen'] },
  { id: 'explore', path: '/map', done: ['shelfOpened'] },
  { id: 'scan', path: '/scan', done: ['scanResolved'] },
  { id: 'qc', path: '/lab', query: { s: 'A' }, done: ['qcDispatchApproved'], partial: ['qcBlocked'] },
  { id: 'fifo', path: '/lab', query: { s: 'B' }, done: ['fifoResolved'], partial: ['fifoWarning'] },
  { id: 'alerts', path: '/alerts', done: ['alertsReviewed'] },
  { id: 'process', path: '/process', done: ['stageOpened'] },
  { id: 'impact', path: '/impact', done: ['impactViewed'] },
]

interface Persisted {
  active: boolean
  index: number
  signals: DemoSignal[]
  startedAt: string | null
}

export const useDemoStore = defineStore('demo', () => {
  const saved = loadPref<Persisted>('demo', { active: false, index: 0, signals: [], startedAt: null })
  const active = ref(saved.active)
  const index = ref(Math.min(Math.max(saved.index, 0), DEMO_STEPS.length - 1))
  const signals = ref<DemoSignal[]>(saved.signals ?? [])
  const startedAt = ref<string | null>(saved.startedAt)
  const minimized = ref(false)

  watch([active, index, signals, startedAt], () =>
    savePref('demo', { active: active.value, index: index.value, signals: signals.value, startedAt: startedAt.value }),
  { deep: true })

  const step = computed(() => DEMO_STEPS[index.value])
  const isDone = (i: number) => DEMO_STEPS[i].done.every((s) => signals.value.includes(s))
  const isPartial = (i: number) => !!DEMO_STEPS[i].partial?.some((s) => signals.value.includes(s))
  const completed = computed(() => DEMO_STEPS.filter((_, i) => isDone(i)).length)
  const progress = computed(() => (completed.value / DEMO_STEPS.length) * 100)

  function signal(s: DemoSignal) {
    if (!signals.value.includes(s)) signals.value.push(s)
  }
  function start() {
    active.value = true
    minimized.value = false
    index.value = 0
    signals.value = []
    startedAt.value = new Date().toISOString()
  }
  function exit() {
    active.value = false
  }
  function go(i: number) {
    index.value = Math.min(Math.max(i, 0), DEMO_STEPS.length - 1)
    minimized.value = false
  }
  function reset() {
    signals.value = []
    index.value = 0
    startedAt.value = new Date().toISOString()
  }

  return { active, index, signals, startedAt, minimized, step, completed, progress, isDone, isPartial, signal, start, exit, go, reset }
})
