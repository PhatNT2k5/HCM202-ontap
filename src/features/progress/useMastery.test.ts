// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { MASTERY_QUESTIONS, QUESTIONS, TEACHER_QUESTIONS } from '../../data/catalog'
import { recordAnswer, resetProgress } from './progressStore'
import { masteryNow } from './useMastery'

beforeEach(() => resetProgress())

describe('mastery counts the teacher questions', () => {
  it('covers FE and teacher questions together', () => {
    expect(MASTERY_QUESTIONS).toHaveLength(QUESTIONS.length + TEACHER_QUESTIONS.length)
  })

  it('a right teacher answer raises the island score', () => {
    expect(masteryNow()).toBe(0)
    recordAnswer(TEACHER_QUESTIONS[0].id, true)
    expect(masteryNow()).toBeGreaterThan(0)
  })
})
