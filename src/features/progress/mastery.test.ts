import { describe, expect, it } from 'vitest'
import { CHAPTERS, QUESTIONS } from '../../data/catalog'
import { CHAPTER_COMPLETE, levelOf, masteryOf, pointsToNextLevel, questionMastery, summarizeMastery } from './mastery'
import type { QuestionStat } from './store'

const stat = (attempts: number, correct: number, lastCorrect: boolean): QuestionStat => ({
  attempts,
  correct,
  lastCorrect,
  lastAt: 1,
})

describe('questionMastery (the worked examples shown to the learner)', () => {
  it('unanswered = 0', () => {
    expect(questionMastery(undefined)).toBe(0)
  })
  it('right first time = 1', () => {
    expect(questionMastery(stat(1, 1, true))).toBeCloseTo(1)
  })
  it('wrong twice then right = 0.7 + 0.3 × 1/3 = 0.80', () => {
    expect(questionMastery(stat(3, 1, true))).toBeCloseTo(0.8)
  })
  it('right then wrong = 0.3 × 1/2 = 0.15', () => {
    expect(questionMastery(stat(2, 1, false))).toBeCloseTo(0.15)
  })
  it('always wrong = 0', () => {
    expect(questionMastery(stat(4, 0, false))).toBe(0)
  })
  it('never exceeds 1 even with inconsistent stored counts', () => {
    expect(questionMastery(stat(1, 3, true))).toBeCloseTo(1)
  })
})

describe('masteryOf', () => {
  it('averages over every id, unanswered count 0, two decimals', () => {
    const stats = { a: stat(1, 1, true), b: stat(3, 1, true) }
    expect(masteryOf(['a', 'b', 'c'], stats)).toBe(60) // (1 + 0.8 + 0) / 3
    expect(masteryOf(['a', 'b', 'c', 'd', 'e', 'f'], { a: stat(2, 1, false) })).toBe(2.5)
  })
  it('empty set = 0', () => {
    expect(masteryOf([], {})).toBe(0)
  })
})

describe('levelOf boundaries', () => {
  it.each([
    [0, 1],
    [19.99, 1],
    [20, 2],
    [39.99, 2],
    [40, 3],
    [59.99, 3],
    [60, 4],
    [79.99, 4],
    [80, 5],
    [100, 5],
  ])('%d → level %d', (score, level) => {
    expect(levelOf(score).level).toBe(level)
  })

  it('points to next level', () => {
    expect(pointsToNextLevel(47.32)).toBe(12.68)
    expect(pointsToNextLevel(80)).toBeNull()
  })
})

describe('summarizeMastery on the real bank', () => {
  const chapterIds = CHAPTERS.map((c) => c.id)

  it('a fresh learner is at 0, level 1, no chapter complete', () => {
    const s = summarizeMastery(QUESTIONS, chapterIds, {})
    expect(s).toMatchObject({ score: 0, done: 0, total: 518, completeChapters: [] })
    expect(s.level.level).toBe(1)
    expect(s.chapters.map((c) => c.total)).toEqual([19, 75, 112, 106, 88, 118])
  })

  it('a chapter completes exactly at the threshold', () => {
    const chapter1 = QUESTIONS.filter((q) => q.chapter === 1) // 19 questions
    const perfect = (n: number) => Object.fromEntries(chapter1.slice(0, n).map((q) => [q.id, stat(1, 1, true)]))
    // 13/19 = 68.42 → not complete; 14/19 = 73.68 → complete
    expect(summarizeMastery(QUESTIONS, chapterIds, perfect(13)).chapters[0].complete).toBe(false)
    const s = summarizeMastery(QUESTIONS, chapterIds, perfect(14))
    expect(s.chapters[0]).toMatchObject({ chapter: 1, score: 73.68, done: 14, complete: true })
    expect(s.chapters[0].score).toBeGreaterThanOrEqual(CHAPTER_COMPLETE)
    expect(s.completeChapters).toEqual([1])
  })

  it('everything right = 100, level 5, all chapters complete', () => {
    const all = Object.fromEntries(QUESTIONS.map((q) => [q.id, stat(1, 1, true)]))
    const s = summarizeMastery(QUESTIONS, chapterIds, all)
    expect(s.score).toBe(100)
    expect(s.level.level).toBe(5)
    expect(s.completeChapters).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('teacher questions do not move the FE score', () => {
    const s = summarizeMastery(QUESTIONS, chapterIds, { 'thay1-c1-01': stat(1, 1, true) })
    expect(s.score).toBe(0)
  })
})
