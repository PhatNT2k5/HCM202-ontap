/** Mock-exam clock. The deadline is an absolute epoch time, so a reload never resets it. */

export function deadlineFor(startedAt: number, minutes: number): number {
  return startedAt + minutes * 60_000
}

export function remainingMs(deadline: number, now: number): number {
  return Math.max(0, deadline - now)
}

/** mm:ss, rounding up so "00:00" only shows once time is really over. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export type ClockLevel = 'normal' | 'low' | 'critical'

export const LOW_MS = 5 * 60_000
export const CRITICAL_MS = 60_000

export function clockLevel(ms: number): ClockLevel {
  if (ms <= CRITICAL_MS) return 'critical'
  if (ms <= LOW_MS) return 'low'
  return 'normal'
}

/** Spoken warning to announce when the clock crosses 5 min or 1 min left (for aria-live). */
export function crossedWarning(previousMs: number, currentMs: number): string | null {
  if (previousMs > CRITICAL_MS && currentMs <= CRITICAL_MS) return 'Còn 1 phút'
  if (previousMs > LOW_MS && currentMs <= LOW_MS) return 'Còn 5 phút'
  return null
}

export interface CountdownOptions {
  deadline: number
  onTick: (remaining: number) => void
  /** called exactly once, when time is up (immediately if it already is) */
  onExpire: () => void
  now?: () => number
  intervalMs?: number
}

/** Ticks every second against the wall clock; returns a stop function. */
export function startCountdown({ deadline, onTick, onExpire, now = Date.now, intervalMs = 1000 }: CountdownOptions): () => void {
  let done = false
  const tick = () => {
    if (done) return
    const left = remainingMs(deadline, now())
    onTick(left)
    if (left === 0) {
      done = true
      clearInterval(timer)
      onExpire()
    }
  }
  const timer: ReturnType<typeof setInterval> = setInterval(tick, intervalMs)
  tick()
  return () => {
    done = true
    clearInterval(timer)
  }
}
