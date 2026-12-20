/**
 * Light / dark theme. "system" follows the device setting. The choice is a per-device preference;
 * index.html applies it before the first paint (no flash).
 */
import { create } from 'zustand'
import { loadPref, savePref } from '@/services/storage'

export type ThemePref = 'system' | 'light' | 'dark'

const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null
const resolve = (p: ThemePref): 'light' | 'dark' => (p === 'system' ? (media?.matches ? 'dark' : 'light') : p)

function apply(mode: 'light' | 'dark') {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', mode === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#020817' : '#001134')
}

interface ThemeState {
  pref: ThemePref
  mode: 'light' | 'dark'
  setPref: (p: ThemePref) => void
}

const initial = loadPref<ThemePref>('theme', 'system')

export const useTheme = create<ThemeState>((set) => ({
  pref: initial,
  mode: resolve(initial),
  setPref: (pref) => {
    savePref('theme', pref)
    const mode = resolve(pref)
    apply(mode)
    set({ pref, mode })
  },
}))

apply(resolve(initial))
media?.addEventListener('change', () => {
  const { pref } = useTheme.getState()
  if (pref !== 'system') return
  const mode = resolve(pref)
  apply(mode)
  useTheme.setState({ mode })
})
