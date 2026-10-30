import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { loadPref, savePref } from '@/services/storage'
import { OPERATORS } from '@/data/layout'

export type ToastKind = 'success' | 'error' | 'warning' | 'info'
export interface Toast {
  id: number
  kind: ToastKind
  title: string
  detail?: string
}

export const useUiStore = defineStore('ui', () => {
  const saved = loadPref('operator', 'WH-01')
  const operatorId = ref(OPERATORS.some((o) => o.id === saved && o.role !== 'SYSTEM') ? saved : 'WH-01')
  const navOpen = ref(false)
  const searchOpen = ref(false)
  const toasts = ref<Toast[]>([])
  let seq = 0

  watch(operatorId, (v) => savePref('operator', v))

  function notify(kind: ToastKind, title: string, detail?: string, ms = 4800) {
    const id = ++seq
    toasts.value.push({ id, kind, title, detail })
    if (toasts.value.length > 4) toasts.value.shift()
    setTimeout(() => dismiss(id), kind === 'error' ? ms + 1800 : ms)
  }
  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  return { operatorId, navOpen, searchOpen, toasts, notify, dismiss }
})
