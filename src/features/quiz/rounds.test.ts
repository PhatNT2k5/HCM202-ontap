import { describe, expect, it } from 'vitest'
import type { Question } from '../../data/types'
import type { SavedSession } from '../progress/store'
import { missedIds, nextRound, repeatsUntilRight, roundOf, scoredRun } from './rounds'
import { buildResult } from './runner'

function q(id: string, answer: Question['answer']): Question {
  return {
    id,
    exams: ['SP24'],
    question: `Câu ${id}`,
    options: { A: 'a', B: 'b', C: 'c', D: 'd' },
    answer,
    uncertain: false,
    note: '',
    image: '',
    sources: [],
    chapter: 1,
  }
}

const questions = [q('a', ['A']), q('b', ['B']), q('c', ['C']), q('d', ['D'])]
const keep = (ids: readonly string[]) => [...ids]

const part: SavedSession = {
  key: 'teacher:thay-1:p2',
  mode: 'teacher',
  label: 'Bộ 1 · Phần 2',
  examId: 'thay-1',
  part: 2,
  questionIds: ['a', 'b', 'c', 'd'],
  // b wrong, d left blank
  answers: { a: ['A'], b: ['C'], c: ['C'] },
  index: 3,
  startedAt: 1_000,
  finished: false,
}

describe('rounds inside a part', () => {
  it('only part runs (not mock exams or whole lists) repeat wrong questions', () => {
    expect(repeatsUntilRight(part)).toBe(true)
    expect(repeatsUntilRight({ mode: 'teacher' })).toBe(false)
    expect(repeatsUntilRight({ mode: 'mock', part: 1 })).toBe(false)
  })

  it('counts wrong and blank questions as still to do', () => {
    expect(missedIds(questions, part.answers)).toEqual(['b', 'd'])
  })

  it('starts the next round with only those, keeping the first answers', () => {
    const r2 = nextRound(part, ['b', 'd'], keep)
    expect(r2).toMatchObject({ round: 2, questionIds: ['b', 'd'], answers: {}, index: 0, partIds: ['a', 'b', 'c', 'd'] })
    expect(r2.firstAnswers).toEqual(part.answers)

    // a third round keeps the whole part and round 1's answers, not round 2's
    const r3 = nextRound({ ...r2, answers: { b: ['B'], d: ['A'] } }, ['d'], keep)
    expect(r3).toMatchObject({ round: 3, questionIds: ['d'], partIds: ['a', 'b', 'c', 'd'] })
    expect(r3.firstAnswers).toEqual(part.answers)
    expect(roundOf(part)).toBe(1)
  })

  it('scores the whole part as first answered', () => {
    const r2 = nextRound(part, ['b', 'd'], keep)
    expect(scoredRun(r2)).toEqual({ ids: ['a', 'b', 'c', 'd'], answers: part.answers })
    expect(scoredRun(part)).toEqual({ ids: part.questionIds, answers: part.answers })
  })
})

describe('result of a part run', () => {
  it('is cleared once the last round is all right', () => {
    const r2 = { ...nextRound(part, ['b', 'd'], keep), answers: { b: ['B'], d: ['D'] } } satisfies SavedSession
    const result = buildResult(r2, questions, 61_000, 'done')
    expect(result).toMatchObject({ rounds: 2, cleared: true })
    expect(result.score).toMatchObject({ total: 4, correct: 2, blank: 1 })
  })

  it('is not cleared when left early or when a run has no parts', () => {
    expect(buildResult(part, questions, 2_000, 'quit').cleared).toBe(false)
    expect(buildResult({ ...part, part: undefined }, questions, 2_000, 'done').cleared).toBe(false)
  })
})
