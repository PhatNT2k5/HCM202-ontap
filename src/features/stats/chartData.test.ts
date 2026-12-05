import { describe, expect, it } from 'vitest'
import type { SessionRecord } from '../progress/store'
import { chapterPoints, dailyActivity, dayKey, niceTicks } from './chartData'

const run = (finishedAt: number, answered: number, correct: number): SessionRecord => ({
  id: String(finishedAt),
  mode: 'exam',
  label: 'x',
  total: answered,
  correct,
  answered,
  durationSec: 60,
  finishedAt,
})

describe('dailyActivity', () => {
  const now = new Date(2026, 11, 5, 15, 0).getTime()

  it('sums finished runs per local day, oldest first, today last', () => {
    const days = dailyActivity(
      [run(new Date(2026, 11, 5, 9).getTime(), 20, 15), run(new Date(2026, 11, 5, 1).getTime(), 10, 4), run(new Date(2026, 11, 3, 22).getTime(), 5, 5)],
      now,
      7,
    )
    expect(days).toHaveLength(7)
    expect(days[6]).toMatchObject({ key: '2026-12-05', answered: 30, correct: 19, runs: 2 })
    expect(days[4]).toMatchObject({ key: '2026-12-03', answered: 5, correct: 5, runs: 1 })
    expect(days[0].key).toBe('2026-11-29')
  })

  it('ignores runs outside the window', () => {
    const old = run(new Date(2026, 10, 1).getTime(), 50, 50)
    expect(dailyActivity([old], now, 14).every((d) => d.answered === 0)).toBe(true)
  })

  it('formats local dates', () => {
    expect(dayKey(new Date(2026, 0, 9))).toBe('2026-01-09')
  })
})

describe('niceTicks', () => {
  it('ends on a round value at or above the maximum', () => {
    expect(niceTicks(10)).toEqual([0, 5, 10])
    expect(niceTicks(12)).toEqual([0, 5, 10, 15])
    expect(niceTicks(87)).toEqual([0, 50, 100])
    expect(niceTicks(0)).toEqual([0, 1])
  })
})

describe('chapterPoints', () => {
  it('splits each chapter into right, wrong and not yet answered', () => {
    const stats = {
      a: { attempts: 1, correct: 1, lastCorrect: true, lastAt: 1 },
      b: { attempts: 2, correct: 1, lastCorrect: false, lastAt: 1 },
    }
    const [p] = chapterPoints(
      [{ id: 1, roman: 'I', title: 'T' }],
      [{ chapter: 1, score: 42.5, done: 2, total: 4, complete: false }],
      () => ['a', 'b', 'c', 'd'],
      stats,
    )
    expect(p).toMatchObject({ mastery: 42.5, covered: 50, correct: 1, wrong: 1, blank: 2, total: 4 })
  })
})
