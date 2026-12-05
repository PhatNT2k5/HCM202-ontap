/**
 * Light / dark theme as one shared store. index.html sets data-theme before first paint;
 * this module keeps it in sync, follows the system until the learner picks one, and saves
 * the choice under the v1 key.
 */
import { useSyncExternalStore } from 'react'

const KEY = 'hcm202:theme'
export type Theme = 'light' | 'dark'

const media = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)') : undefined

function systemTheme(): Theme {
  return media?.matches ? 'dark' : 'light'
}

function savedTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

let theme: Theme = typeof window === 'undefined' ? 'light' : (savedTheme() ?? systemTheme())
const listeners = new Set<() => void>()

function apply(next: Theme): void {
  theme = next
  document.documentElement.setAttribute('data-theme', next)
  listeners.forEach((fn) => fn())
}

media?.addEventListener?.('change', () => {
  if (!savedTheme()) apply(systemTheme())
})

export function toggleTheme(): void {
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  try {
    window.localStorage.setItem(KEY, next)
  } catch {
    // still switches for this visit
  }
  apply(next)
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => theme,
    () => 'light',
  )
}
