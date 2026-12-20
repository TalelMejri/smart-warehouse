import { useEffect, useState } from 'react'
import { useNavigation } from 'react-router'
import { cn } from '@/lib/utils'

/**
 * Brand loading screen (LOGISPARK mark + scan line + progress bar). Same look and CSS classes (".swl…", defined in
 * index.html) as the HTML preloader shown before JavaScript, so React takes over without a visible change.
 * `inline` = inside the application shell (data loading) instead of full screen.
 */
export function BrandLoader({ text, inline }: { text?: string; inline?: boolean }) {
  return (
    <div className={cn('swl', inline && 'swl-inline')} role="status" aria-live="polite" aria-busy="true">
      <div className="swl-card">
        <div className="swl-mark">
          <img src="logispark-mark.svg" alt="" />
          <span className="swl-scan" />
        </div>
        {!inline && (
          <>
            <div className="swl-name">LOGISPARK</div>
            <div className="swl-brand">DERBIGUM AFRICA</div>
          </>
        )}
        <div className="swl-track">
          <span />
        </div>
        <p className="swl-text">{text}</p>
      </div>
    </div>
  )
}

/** Minimum time the preloader stays (from page start), so the brand animation is seen, never just flashed. */
const MIN_VISIBLE_MS = 900
let hidden = false
/** Pages currently holding the preloader, by name (a repeated call with the same name is ignored). */
const holds = new Map<string, () => void>()

/** Fades the HTML preloader out, then removes it. Waits while a page holds it (e.g. the 3D scene). */
export function hidePreloader(force = false) {
  if (hidden || typeof document === 'undefined' || (holds.size > 0 && !force)) return
  hidden = true
  const el = document.getElementById('preloader')
  if (!el) return
  const wait = Math.max(0, MIN_VISIBLE_MS - performance.now())
  setTimeout(() => {
    el.classList.add('swl-hide')
    setTimeout(() => el.remove(), 450)
  }, wait)
}

/**
 * Keeps the preloader until the page is really ready (call the returned function), at most `maxMs`.
 * Call it during the page's first render (before the app's own "hide" effect runs).
 */
export function holdPreloader(name: string, maxMs = 3000): () => void {
  if (hidden) return () => undefined
  const existing = holds.get(name)
  if (existing) return existing
  const release = () => {
    if (holds.get(name) !== release) return
    holds.delete(name)
    if (holds.size === 0) hidePreloader(true)
  }
  holds.set(name, release)
  setTimeout(release, maxMs)
  return release
}

/** Thin orange bar at the top while the next page loads (only if it takes more than 120 ms: no flicker). */
export function NavigationProgress() {
  const busy = useNavigation().state !== 'idle'
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!busy) return setShow(false)
    const id = setTimeout(() => setShow(true), 120)
    return () => clearTimeout(id)
  }, [busy])
  if (!show) return null
  return (
    <div className="no-print pointer-events-none fixed inset-x-0 top-0 z-[80] h-[3px] overflow-hidden bg-brand/20" role="progressbar" aria-label="Loading">
      <div className="h-full w-2/5 animate-[route-progress_1s_ease-in-out_infinite] rounded-full bg-brand" />
    </div>
  )
}
