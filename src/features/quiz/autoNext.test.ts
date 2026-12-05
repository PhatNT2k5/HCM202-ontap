import { describe, expect, it } from 'vitest'
import { shouldAutoAdvance } from './autoNext'

const base = { enabled: true, isMock: false, isLast: false, correct: true, justGradedId: 'q1', questionId: 'q1' }

describe('shouldAutoAdvance', () => {
  it('moves on right after a correct answer', () => {
    expect(shouldAutoAdvance(base)).toBe(true)
  })

  it('stays when off, wrong, in a mock, on the last question or on an old question', () => {
    expect(shouldAutoAdvance({ ...base, enabled: false })).toBe(false)
    expect(shouldAutoAdvance({ ...base, correct: false })).toBe(false)
    expect(shouldAutoAdvance({ ...base, isMock: true })).toBe(false)
    expect(shouldAutoAdvance({ ...base, isLast: true })).toBe(false)
    expect(shouldAutoAdvance({ ...base, justGradedId: null })).toBe(false)
    expect(shouldAutoAdvance({ ...base, justGradedId: 'q0' })).toBe(false)
  })
})
