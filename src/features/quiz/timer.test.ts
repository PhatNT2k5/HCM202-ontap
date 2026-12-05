import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clockLevel, crossedWarning, deadlineFor, formatClock, remainingMs, startCountdown } from './timer'

describe('formatClock', () => {
  it.each([
    [60 * 60_000, '60:00'],
    [59 * 60_000 + 1, '59:01'], // rounds up: 00:00 only when time is really over
    [61_000, '01:01'],
    [999, '00:01'],
    [0, '00:00'],
    [-5000, '00:00'],
  ])('%d ms → %s', (ms, text) => {
    expect(formatClock(ms)).toBe(text)
  })
})

describe('deadline arithmetic', () => {
  it('deadline is absolute, so a reload keeps the remaining time', () => {
    const startedAt = 1_000_000
    const deadline = deadlineFor(startedAt, 60)
    expect(deadline - startedAt).toBe(3_600_000)
    // page reloaded 17 min 30 s after start: the clock resumes from the same deadline
    expect(formatClock(remainingMs(deadline, startedAt + 17.5 * 60_000))).toBe('42:30')
    expect(remainingMs(deadline, deadline + 1)).toBe(0)
  })

  it('levels and spoken warnings', () => {
    expect(clockLevel(5 * 60_000 + 1)).toBe('normal')
    expect(clockLevel(5 * 60_000)).toBe('low')
    expect(clockLevel(60_000)).toBe('critical')
    expect(crossedWarning(5 * 60_000 + 500, 5 * 60_000 - 500)).toBe('Còn 5 phút')
    expect(crossedWarning(60_500, 59_500)).toBe('Còn 1 phút')
    expect(crossedWarning(30_000, 29_000)).toBeNull()
  })
})

describe('startCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('ticks every second and expires exactly once', () => {
    const ticks: number[] = []
    const onExpire = vi.fn()
    startCountdown({ deadline: 3000, onTick: (ms) => ticks.push(ms), onExpire })
    expect(ticks).toEqual([3000])
    vi.advanceTimersByTime(10_000)
    expect(ticks).toEqual([3000, 2000, 1000, 0])
    expect(onExpire).toHaveBeenCalledTimes(1)
  })

  it('expires immediately when reopened after the deadline (auto-submit on reload)', () => {
    vi.setSystemTime(10_000)
    const onExpire = vi.fn()
    startCountdown({ deadline: 5000, onTick: () => {}, onExpire })
    expect(onExpire).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(5000)
    expect(onExpire).toHaveBeenCalledTimes(1)
  })

  it('follows the wall clock, not the number of ticks (throttled background tab)', () => {
    const onExpire = vi.fn()
    let wall = 0
    startCountdown({ deadline: 60_000, onTick: () => {}, onExpire, now: () => wall })
    wall = 61_000 // the tab slept: one tick arrives a minute later
    vi.advanceTimersByTime(1000)
    expect(onExpire).toHaveBeenCalledTimes(1)
  })

  it('stop() cancels without expiring', () => {
    const onExpire = vi.fn()
    const stop = startCountdown({ deadline: 2000, onTick: () => {}, onExpire })
    stop()
    vi.advanceTimersByTime(5000)
    expect(onExpire).not.toHaveBeenCalled()
  })
})
