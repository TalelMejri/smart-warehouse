/**
 * Installable app (PWA): service worker registration, the browser's install prompt and update detection.
 * - Android / Chrome / Edge: the browser fires `beforeinstallprompt`; we keep it and offer an "Install" button.
 * - iPhone / iPad (Safari): no prompt exists; we show the Share → "Add to Home Screen" steps instead.
 * - A new deployment installs a new service worker in the background; the user is offered a reload.
 */
import { create } from 'zustand'
import { loadPref, savePref } from './storage'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && typeof document !== 'undefined' && 'ontouchend' in document)
const standalone = () =>
  typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true)

interface PwaState {
  /** The deferred browser prompt (Android / desktop Chromium). */
  promptEvent: BeforeInstallPromptEvent | null
  isIOS: boolean
  installed: boolean
  updateReady: boolean
  /** Banner dismissed recently (remembered 14 days). */
  dismissed: boolean
}

export const usePwa = create<PwaState>(() => ({
  promptEvent: null,
  isIOS,
  installed: standalone(),
  updateReady: false,
  dismissed: Date.now() - loadPref<number>('installDismissedAt', 0) < 14 * 86_400_000,
}))

/** Installation is possible here: a browser prompt is available, or iOS Safari outside the installed app. */
export const canInstall = (s: PwaState) => !s.installed && (!!s.promptEvent || s.isIOS)

export function dismissInstall() {
  savePref('installDismissedAt', Date.now())
  usePwa.setState({ dismissed: true })
}

/** Opens the browser's install dialog. Returns false when the platform needs manual steps (iOS). */
export async function promptInstall(): Promise<boolean> {
  const e = usePwa.getState().promptEvent
  if (!e) return false
  await e.prompt()
  const choice = await e.userChoice
  usePwa.setState({ promptEvent: null, installed: choice.outcome === 'accepted' })
  return true
}

let waiting: ServiceWorker | null = null

/** Loads the new version (the new worker is already active or is told to activate now). */
export function applyUpdate() {
  if (!waiting) return window.location.reload()
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
  waiting.postMessage({ type: 'SKIP_WAITING' })
}

export function initPwa() {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    usePwa.setState({ promptEvent: e as BeforeInstallPromptEvent })
  })
  window.addEventListener('appinstalled', () => usePwa.setState({ installed: true, promptEvent: null }))

  // Development serves modules directly: a service worker would only cache stale files.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', async () => {
    try {
      const hadController = !!navigator.serviceWorker.controller
      // A new deployment's worker activates by itself: offer a reload (not on the very first install).
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController) usePwa.setState({ updateReady: true })
      })
      const reg = await navigator.serviceWorker.register(new URL('service-worker.js', document.baseURI), { scope: './', updateViaCache: 'none' })
      const track = (sw: ServiceWorker | null) => {
        if (!sw) return
        sw.addEventListener('statechange', () => {
          // "installed" while another worker controls the page = a new version is ready.
          if (sw.state === 'installed' && navigator.serviceWorker.controller) {
            waiting = sw
            usePwa.setState({ updateReady: true })
          }
        })
      }
      if (reg.waiting && navigator.serviceWorker.controller) {
        waiting = reg.waiting
        usePwa.setState({ updateReady: true })
      }
      reg.addEventListener('updatefound', () => track(reg.installing))
      // Look for a new deployment every hour while the app stays open (warehouse tablets).
      setInterval(() => reg.update().catch(() => undefined), 3_600_000)
    } catch {
      /* not fatal: the app works without offline support */
    }
  })
}
