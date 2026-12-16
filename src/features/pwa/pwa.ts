/**
 * Installable-app (PWA) state: service-worker updates, offline readiness and the
 * browser's install prompt, exposed as a tiny external store for React.
 */
import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallPlatform = 'prompt' | 'ios' | 'manual'

export interface PwaState {
  needRefresh: boolean
  offlineReady: boolean
  /** running as an installed app window */
  standalone: boolean
  /** a native install prompt is available (Chrome / Edge / Android) */
  canPrompt: boolean
  platform: InstallPlatform
}

function detectStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
  return iosStandalone || window.matchMedia?.('(display-mode: standalone)').matches === true
}

function detectIos(): boolean {
  const ua = navigator.userAgent
  // iPadOS reports itself as a Mac, but with touch points
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

let state: PwaState = {
  needRefresh: false,
  offlineReady: false,
  standalone: detectStandalone(),
  canPrompt: false,
  platform: detectIos() ? 'ios' : 'manual',
}
const listeners = new Set<() => void>()
let deferredPrompt: BeforeInstallPromptEvent | null = null
let updateServiceWorker: ((reload?: boolean) => Promise<void>) | null = null

function patch(next: Partial<PwaState>): void {
  state = { ...state, ...next }
  listeners.forEach((fn) => fn())
}

export function usePwa(): PwaState {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => state,
    () => state,
  )
}

let started = false
const UPDATE_CHECK_MS = 60 * 60 * 1000

export function initPwa(): void {
  if (started) return
  started = true

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // show our own install button instead of the mini-infobar
    deferredPrompt = e as BeforeInstallPromptEvent
    patch({ canPrompt: true, platform: 'prompt' })
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    patch({ canPrompt: false })
  })
  window.matchMedia?.('(display-mode: standalone)').addEventListener?.('change', () => patch({ standalone: detectStandalone() }))

  if (!('serviceWorker' in navigator)) return
  // The update notice is not shown on the quiz page and can be dismissed, so a learner
  // could stay on an old question bank for days. Sessions are saved (a mock keeps an
  // absolute deadline), so a reload while the window is hidden loses nothing.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && state.needRefresh) void applyUpdate()
  })
  try {
    updateServiceWorker = registerSW({
      onNeedRefresh: () => {
        patch({ needRefresh: true })
        if (document.visibilityState === 'hidden') void applyUpdate()
      },
      onOfflineReady: () => patch({ offlineReady: true }),
      onRegisterError: (error: unknown) => console.warn('[pwa] service worker registration failed', error),
      // learners keep the tab open for days: look for a new version every hour while it is in use
      onRegisteredSW: (_url: string, registration: ServiceWorkerRegistration | undefined) => {
        if (!registration) return
        setInterval(() => {
          if (!navigator.onLine || document.visibilityState !== 'visible') return
          registration.update().catch((error: unknown) => console.warn('[pwa] update check failed', error))
        }, UPDATE_CHECK_MS)
      },
    })
  } catch (error) {
    console.warn('[pwa] cannot register service worker', error)
  }
}

/** Opens the native install dialog; returns false when the browser has none. */
export async function promptInstall(): Promise<boolean> {
  if (!deferredPrompt) return false
  const event = deferredPrompt
  deferredPrompt = null
  patch({ canPrompt: false })
  try {
    await event.prompt()
    await event.userChoice
  } catch (error) {
    console.warn('[pwa] install prompt failed', error)
  }
  return true
}

export async function applyUpdate(): Promise<void> {
  patch({ needRefresh: false })
  if (updateServiceWorker) await updateServiceWorker(true)
  else window.location.reload()
}

export function dismissUpdate(): void {
  patch({ needRefresh: false })
}

export function dismissOfflineReady(): void {
  patch({ offlineReady: false })
}

/* ───────────── optional full offline copy of the original screenshots ───────────── */

export const IMAGE_CACHE = 'hcm202-question-images'

export async function countCachedImages(urls: string[]): Promise<number> {
  if (!('caches' in window)) return 0
  try {
    const cache = await caches.open(IMAGE_CACHE)
    const keys = await cache.keys()
    const cached = new Set(keys.map((r) => new URL(r.url).pathname))
    return urls.filter((u) => cached.has(new URL(u, window.location.href).pathname)).length
  } catch (error) {
    console.warn('[pwa] cannot read image cache', error)
    return 0
  }
}

/** Downloads every screenshot into the same cache the service worker reads from. */
export async function cacheAllImages(urls: string[], onProgress: (done: number, failed: number) => void): Promise<void> {
  if (!('caches' in window)) throw new Error('Trình duyệt không hỗ trợ lưu offline')
  const cache = await caches.open(IMAGE_CACHE)
  const keys = await cache.keys()
  const have = new Set(keys.map((r) => new URL(r.url).pathname))
  const todo = urls.filter((u) => !have.has(new URL(u, window.location.href).pathname))
  let done = urls.length - todo.length
  let failed = 0
  onProgress(done, failed)

  const queue = [...todo]
  const worker = async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      try {
        const res = await fetch(url, { cache: 'no-cache' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        await cache.put(url, res)
        done += 1
      } catch (error) {
        failed += 1
        console.warn('[pwa] image not cached', url, error)
      }
      onProgress(done, failed)
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
}
