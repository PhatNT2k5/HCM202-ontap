import { useSyncExternalStore } from 'react'

export interface Route {
  path: string
  params: URLSearchParams
}

function readHash(): string {
  return window.location.hash.replace(/^#/, '') || '/'
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** Hash routing keeps deep links working on static hosts (GitHub Pages) without rewrites. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, readHash, () => '/')
  const [path, query = ''] = hash.split('?')
  return { path: path || '/', params: new URLSearchParams(query) }
}

export function href(path: string, params?: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== '') query.set(key, String(value))
  }
  const qs = query.toString()
  return `#${path}${qs ? `?${qs}` : ''}`
}

export function navigate(path: string, params?: Record<string, string | number | undefined>): void {
  window.location.hash = href(path, params).slice(1)
}
