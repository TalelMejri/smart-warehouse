/** LocalStorage persistence. All access is wrapped: storage can be full, disabled or private. */
import type { WarehouseState } from '@/models/types'
import { STATE_VERSION } from '@/data/seed'

const STATE_KEY = 'smart-warehouse:state'

export function loadState(): WarehouseState | null {
  try {
    const raw = localStorage.getItem(STATE_KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as WarehouseState
    return s && s.version === STATE_VERSION && Array.isArray(s.lots) ? s : null
  } catch {
    return null
  }
}

export function saveState(s: WarehouseState): boolean {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(s))
    return true
  } catch {
    return false
  }
}

export function loadPref<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`smart-warehouse:${key}`)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function savePref(key: string, value: unknown) {
  try {
    localStorage.setItem(`smart-warehouse:${key}`, JSON.stringify(value))
  } catch {
    /* storage unavailable — preference kept in memory only */
  }
}
