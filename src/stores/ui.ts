import { create } from 'zustand'

export type ToastKind = 'success' | 'error' | 'warning' | 'info'
export interface Toast {
  id: number
  kind: ToastKind
  title: string
  detail?: string
}

interface UiState {
  /** Operator code of the signed-in employee (set by the session), recorded in every event. */
  operatorId: string
  navOpen: boolean
  searchOpen: boolean
  toasts: Toast[]
  setOperator: (id: string) => void
  setNavOpen: (open: boolean) => void
  setSearchOpen: (open: boolean) => void
  notify: (kind: ToastKind, title: string, detail?: string, ms?: number) => void
  dismiss: (id: number) => void
}

let seq = 0

export const useUiStore = create<UiState>((set, get) => ({
  operatorId: '',
  navOpen: false,
  searchOpen: false,
  toasts: [],
  setOperator: (operatorId) => set({ operatorId }),
  setNavOpen: (navOpen) => set({ navOpen }),
  setSearchOpen: (searchOpen) => set({ searchOpen }),
  notify: (kind, title, detail, ms = 4800) => {
    const id = ++seq
    const toasts = [...get().toasts, { id, kind, title, detail }]
    set({ toasts: toasts.length > 4 ? toasts.slice(-4) : toasts })
    setTimeout(() => get().dismiss(id), kind === 'error' ? ms + 1800 : ms)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}))
