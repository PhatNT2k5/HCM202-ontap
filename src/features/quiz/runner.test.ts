import { describe, expect, it } from 'vitest'
import type { Question } from '../../data/types'
import type { SavedSession } from '../progress/store'
import { buildResult, formatDuration, keyAction, mockAnswerResults, mockPick, navState, recordOf } from './runner'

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

describe('keyAction', () => {
  it.each([
    ['1', 'A'],
    ['4', 'D'],
    ['b', 'B'],
    ['C', 'C'],
  ])('%s picks %s', (key, letter) => {
    expect(keyAction({ key })).toEqual({ kind: 'pick', letter })
  })

  it('maps navigation and tools', () => {
    expect(keyAction({ key: 'Enter' })).toEqual({ kind: 'primary' })
    expect(keyAction({ key: 'ArrowRight' })).toEqual({ kind: 'next' })
    expect(keyAction({ key: 'ArrowLeft' })).toEqual({ kind: 'prev' })
    expect(keyAction({ key: 'i' })).toEqual({ kind: 'image' })
    expect(keyAction({ key: 'g' })).toEqual({ kind: 'explain' })
    expect(keyAction({ key: 'f' })).toEqual({ kind: 'flag' })
    expect(keyAction({ key: 'n' })).toEqual({ kind: 'autoNext' })
  })

  it('leaves modified keys, form fields and links alone', () => {
    expect(keyAction({ key: '1', ctrlKey: true })).toBeNull()
    expect(keyAction({ key: 'a', targetTag: 'INPUT' })).toBeNull()
    expect(keyAction({ key: 'Enter', targetHandlesEnter: true })).toBeNull()
    expect(keyAction({ key: '5' })).toBeNull()
    expect(keyAction({ key: 'Escape' })).toBeNull()
  })
})

describe('mockPick', () => {
  it('replaces the pick of a single-answer question', () => {
    expect(mockPick({ x: ['A'] }, q('x', ['B']), 'C')).toEqual({ x: ['C'] })
  })

  it('toggles picks of a multi-answer question and drops an empty one', () => {
    const multi = q('m', ['A', 'C'])
    const one = mockPick({}, multi, 'C')
    const two = mockPick(one, multi, 'A')
    expect(two).toEqual({ m: ['A', 'C'] })
    expect(mockPick(mockPick(two, multi, 'A'), multi, 'C')).toEqual({})
  })

  it('does not mutate the input', () => {
    const answers = { x: ['A' as const] }
    mockPick(answers, q('x', ['B']), 'B')
    expect(answers).toEqual({ x: ['A'] })
  })
})

describe('navState', () => {
  const question = q('x', ['B'])
  it('hides right/wrong in a mock exam', () => {
    expect(navState(question, { x: ['A'] }, true)).toBe('answered')
  })
  it('shows right/wrong in practice', () => {
    expect(navState(question, { x: ['A'] }, false)).toBe('wrong')
    expect(navState(question, { x: ['B'] }, false)).toBe('correct')
    expect(navState(question, {}, false)).toBe('blank')
  })
})

describe('results', () => {
  const questions = [q('a', ['A']), q('b', ['B']), q('a', ['A']), q('c', ['C'])]
  const session: SavedSession = {
    key: 'mock',
    mode: 'mock',
    label: 'Thi thử',
    questionIds: questions.map((x) => x.id),
    answers: { a: ['A'], b: ['C'] },
    index: 0,
    startedAt: 1_000,
    deadline: 61_000,
    finished: false,
  }

  it('scores like the paper and records the run', () => {
    const result = buildResult(session, questions, 31_400, 'done')
    expect(result.score).toMatchObject({ total: 4, correct: 2, answered: 3, blank: 1 })
    expect(result.durationSec).toBe(30)
    expect(recordOf(result, 99)).toEqual({
      id: 'mock-1000',
      mode: 'mock',
      label: 'Thi thử',
      examId: undefined,
      chapter: undefined,
      total: 4,
      correct: 2,
      answered: 3,
      durationSec: 30,
      finishedAt: 99,
    })
  })

  it('stores each answered question once on submit', () => {
    expect(mockAnswerResults(questions, session.answers)).toEqual([
      { id: 'a', correct: true },
      { id: 'b', correct: false },
    ])
  })
})

describe('formatDuration', () => {
  it('reads naturally', () => {
    expect(formatDuration(42)).toBe('42 giây')
    expect(formatDuration(125)).toBe('2 phút 5 giây')
    expect(formatDuration(3720)).toBe('1 giờ 2 phút')
  })
})
