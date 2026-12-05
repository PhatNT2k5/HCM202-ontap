import { describe, expect, it } from 'vitest'
import { bestExamScore, coverage, formatScore10 } from './coverage'
import type { SessionRecord } from './store'

const stat = (lastCorrect: boolean) => ({ attempts: 1, correct: lastCorrect ? 1 : 0, lastCorrect, lastAt: 1 })

describe('coverage', () => {
  it('counts distinct answered questions by their latest answer', () => {
    const stats = { a: stat(true), b: stat(false), c: stat(true), z: stat(true) }
    expect(coverage(['a', 'b', 'c', 'd', 'a'], stats)).toEqual({ done: 3, correct: 2, wrong: 1, total: 4 })
  })

  it('handles an empty list', () => {
    expect(coverage([], {})).toEqual({ done: 0, correct: 0, wrong: 0, total: 0 })
  })
})

function record(over: Partial<SessionRecord>): SessionRecord {
  return { id: 'r', mode: 'exam', label: 'Đề', examId: 'SP24', total: 60, correct: 30, answered: 60, durationSec: 60, finishedAt: 1, ...over }
}

describe('bestExamScore', () => {
  it('is null when the exam was never finished', () => {
    expect(bestExamScore([record({ examId: 'FA25' })], 'SP24')).toBeNull()
  })

  it('takes the best of practice and mock runs of that exam only', () => {
    const sessions = [
      record({ correct: 30 }),
      record({ mode: 'mock', correct: 51 }),
      record({ mode: 'chapter', correct: 60, examId: undefined }),
      record({ mode: 'random', correct: 60, examId: 'SP24' }),
    ]
    expect(bestExamScore(sessions, 'SP24')).toBe(8.5)
  })

  it('ignores empty records', () => {
    expect(bestExamScore([record({ total: 0, correct: 0 })], 'SP24')).toBeNull()
  })
})

describe('formatScore10', () => {
  it('uses a decimal comma', () => {
    expect(formatScore10(8.5)).toBe('8,5')
    expect(formatScore10(10)).toBe('10')
  })
})
