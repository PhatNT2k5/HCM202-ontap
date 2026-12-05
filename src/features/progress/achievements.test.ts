import { describe, expect, it } from 'vitest'
import { CHAPTERS, EXAMS, QUESTIONS, QUESTION_BY_ID } from '../../data/catalog'
import { computeBadges, frequentMistakes, longestStreak, weakChapters } from './achievements'
import { summarizeMastery } from './mastery'
import { EMPTY_PROGRESS, type ProgressState, type SessionRecord } from './store'

const DAY = 86_400_000
const noon = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime()
const known = (id: string) => QUESTION_BY_ID.has(id)

function badge(p: ProgressState, id: string) {
  const b = computeBadges(QUESTIONS, EXAMS, p).find((x) => x.id === id)
  if (!b) throw new Error(`no badge ${id}`)
  return b
}

function mock(total: number, correct: number): SessionRecord {
  return { id: `m${total}-${correct}`, mode: 'mock', label: 'Thi thử', total, correct, answered: total, durationSec: 60, finishedAt: 1 }
}

describe('longestStreak', () => {
  it('counts consecutive local days, ignoring several events per day', () => {
    const t = [noon(2026, 11, 29), noon(2026, 11, 30), noon(2026, 11, 30) + 3600_000, noon(2026, 12, 1), noon(2026, 12, 5)]
    expect(longestStreak(t)).toBe(3) // 29 → 30 → 1 crosses a month end
  })
  it('no activity = 0, one day = 1', () => {
    expect(longestStreak([])).toBe(0)
    expect(longestStreak([noon(2026, 1, 1), noon(2026, 1, 1) + 1000])).toBe(1)
  })
  it('a gap breaks the run', () => {
    expect(longestStreak([noon(2026, 1, 1), noon(2026, 1, 1) + 2 * DAY])).toBe(1)
  })
})

describe('badges', () => {
  it('a fresh learner has none', () => {
    expect(computeBadges(QUESTIONS, EXAMS, EMPTY_PROGRESS).filter((b) => b.achieved)).toEqual([])
  })

  it('half of the bank = 259 of 518 questions', () => {
    const stats = Object.fromEntries(QUESTIONS.slice(0, 259).map((q) => [q.id, { attempts: 1, correct: 0, lastCorrect: false, lastAt: 1 }]))
    expect(badge({ ...EMPTY_PROGRESS, stats }, 'half-bank')).toMatchObject({ achieved: true, target: 259 })
    const fewer = Object.fromEntries(Object.entries(stats).slice(1))
    expect(badge({ ...EMPTY_PROGRESS, stats: fewer }, 'half-bank').achieved).toBe(false)
  })

  it('own an exam: every distinct question of one exam right last time (repeated questions count once)', () => {
    const sp24 = EXAMS.find((e) => e.code === 'SP24')
    if (!sp24) throw new Error('SP24 missing')
    const stats = Object.fromEntries(sp24.questionIds.map((id) => [id, { attempts: 1, correct: 1, lastCorrect: true, lastAt: 1 }]))
    expect(badge({ ...EMPTY_PROGRESS, stats }, 'own-exam')).toMatchObject({ achieved: true, current: 59, target: 59 })
  })

  it('mock ≥ 8 needs a long enough mock', () => {
    expect(badge({ ...EMPTY_PROGRESS, sessions: [mock(5, 5)] }, 'mock-8').achieved).toBe(false)
    expect(badge({ ...EMPTY_PROGRESS, sessions: [mock(60, 47)] }, 'mock-8').achieved).toBe(false) // 7.8
    expect(badge({ ...EMPTY_PROGRESS, sessions: [mock(60, 48)] }, 'mock-8').achieved).toBe(true) // 8.0
  })

  it('clean wrong list only counts after having missed something', () => {
    const right = { a: { attempts: 1, correct: 1, lastCorrect: true, lastAt: 1 } }
    expect(badge({ ...EMPTY_PROGRESS, stats: right }, 'clean-wrong').achieved).toBe(false)
    const fixed = { a: { attempts: 2, correct: 1, lastCorrect: true, lastAt: 1 } }
    expect(badge({ ...EMPTY_PROGRESS, stats: fixed }, 'clean-wrong').achieved).toBe(true)
    expect(badge({ ...EMPTY_PROGRESS, stats: fixed, wrong: ['fa24-001'] }, 'clean-wrong').achieved).toBe(false)
  })

  it('3-day streak from answers and finished runs together', () => {
    const p: ProgressState = {
      ...EMPTY_PROGRESS,
      stats: { a: { attempts: 1, correct: 1, lastCorrect: true, lastAt: noon(2026, 12, 1) } },
      sessions: [{ ...mock(5, 1), finishedAt: noon(2026, 12, 2) }, { ...mock(5, 1), finishedAt: noon(2026, 12, 3) }],
    }
    expect(badge(p, 'streak-3').achieved).toBe(true)
  })
})

describe('improvement panel', () => {
  it('weak chapters: started, below 70, weakest first, at most 2', () => {
    const stats: ProgressState['stats'] = {}
    for (const q of QUESTIONS.filter((x) => x.chapter === 3).slice(0, 10)) stats[q.id] = { attempts: 1, correct: 1, lastCorrect: true, lastAt: 1 }
    for (const q of QUESTIONS.filter((x) => x.chapter === 5).slice(0, 2)) stats[q.id] = { attempts: 1, correct: 1, lastCorrect: true, lastAt: 1 }
    for (const q of QUESTIONS.filter((x) => x.chapter === 1)) stats[q.id] = { attempts: 1, correct: 1, lastCorrect: true, lastAt: 1 }
    const summary = summarizeMastery(QUESTIONS, CHAPTERS.map((c) => c.id), stats)
    expect(weakChapters(summary.chapters).map((c) => c.chapter)).toEqual([5, 3]) // chapter 1 is complete, others untouched
  })

  it('frequent mistakes: still wrong, missed ≥ 2 times, most missed first', () => {
    const p: ProgressState = {
      ...EMPTY_PROGRESS,
      stats: {
        'fa24-001': { attempts: 3, correct: 0, lastCorrect: false, lastAt: 5 },
        'fa24-002': { attempts: 4, correct: 1, lastCorrect: false, lastAt: 9 },
        'fa24-003': { attempts: 2, correct: 1, lastCorrect: false, lastAt: 9 }, // missed once
        'fa24-004': { attempts: 5, correct: 2, lastCorrect: true, lastAt: 9 }, // fixed already
        gone: { attempts: 9, correct: 0, lastCorrect: false, lastAt: 9 }, // not in the bank any more
      },
      wrong: ['fa24-001', 'fa24-002', 'fa24-003', 'gone'],
    }
    expect(frequentMistakes(p, known)).toEqual([
      { id: 'fa24-002', misses: 3, attempts: 4 },
      { id: 'fa24-001', misses: 3, attempts: 3 },
    ])
  })
})
