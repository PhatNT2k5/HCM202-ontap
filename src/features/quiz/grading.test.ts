import { describe, expect, it } from 'vitest'
import type { Letter, Question } from '../../data/types'
import { isCorrect, missedQuestions, scoreSession } from './grading'

function q(id: string, answer: Letter[]): Question {
  return {
    id,
    exams: [],
    question: id,
    options: { A: 'a', B: 'b', C: 'c', D: 'd' },
    answer,
    uncertain: false,
    note: '',
    image: '',
    sources: [],
    chapter: 1,
  }
}

describe('isCorrect', () => {
  it('single answer', () => {
    expect(isCorrect(q('1', ['B']), ['B'])).toBe(true)
    expect(isCorrect(q('1', ['B']), ['A'])).toBe(false)
  })

  it('multi answer needs exactly the keyed set, in any order', () => {
    const three = q('m', ['A', 'B', 'D'])
    expect(isCorrect(three, ['D', 'A', 'B'])).toBe(true)
    expect(isCorrect(three, ['A', 'B'])).toBe(false) // missing one
    expect(isCorrect(three, ['A', 'B', 'C', 'D'])).toBe(false) // one too many
    expect(isCorrect(three, ['A', 'B', 'C'])).toBe(false) // same size, wrong set
  })

  it('blank is wrong', () => {
    expect(isCorrect(q('1', ['A']), undefined)).toBe(false)
    expect(isCorrect(q('1', ['A']), [])).toBe(false)
  })
})

describe('scoreSession', () => {
  const questions = [q('a', ['A']), q('b', ['B']), q('c', ['C', 'D']), q('d', ['D'])]

  it('counts right, wrong and blank; blank scores as wrong', () => {
    const s = scoreSession(questions, { a: ['A'], b: ['C'], c: ['D', 'C'] })
    expect(s).toEqual({ total: 4, answered: 3, correct: 2, wrong: 1, blank: 1, percent: 50, score10: 5 })
  })

  it('score on 10 has one decimal', () => {
    const sixty = Array.from({ length: 60 }, (_, i) => q(`q${i}`, ['A']))
    const answers = Object.fromEntries(sixty.slice(0, 47).map((x) => [x.id, ['A'] as Letter[]]))
    const s = scoreSession(sixty, answers)
    expect(s.correct).toBe(47)
    expect(s.score10).toBe(7.8)
    expect(s.percent).toBe(78)
  })

  it('empty run scores 0 without dividing by zero', () => {
    expect(scoreSession([], {})).toMatchObject({ total: 0, percent: 0, score10: 0 })
  })

  it('a question printed twice in a paper counts twice', () => {
    const twice = [q('x', ['A']), q('y', ['B']), q('x', ['A'])]
    expect(scoreSession(twice, { x: ['A'], y: ['A'] })).toMatchObject({ total: 3, correct: 2, answered: 3 })
  })
})

describe('missedQuestions', () => {
  it('lists wrong and blank questions once, in run order', () => {
    const run = [q('a', ['A']), q('b', ['B']), q('a', ['A']), q('c', ['C'])]
    expect(missedQuestions(run, { b: ['B'], c: ['D'] }).map((x) => x.id)).toEqual(['a', 'c'])
  })
})
