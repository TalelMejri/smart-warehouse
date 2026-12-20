/**
 * LocalStorage for per-browser preferences only (language, demo progress).
 * Warehouse data lives in Firestore. All access is wrapped: storage can be full, disabled or private.
 */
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
