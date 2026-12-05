/**
 * Run `fn` once the browser is idle (after first paint), at the latest after `timeout` ms.
 * Returns a cancel function, so it can be used directly as an effect body.
 */
export function onIdle(fn: () => void, timeout = 4000): () => void {
  // Safari has no requestIdleCallback
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(fn, { timeout })
    return () => window.cancelIdleCallback(id)
  }
  const id = setTimeout(fn, Math.min(timeout, 1200))
  return () => clearTimeout(id)
}
