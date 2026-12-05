import { describe, expect, it } from 'vitest'
import { formatDelay, parseAutoNext, shouldAutoAdvance } from './autoNext'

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

describe('parseAutoNext', () => {
  it('defaults to off, 1.2 s', () => {
    expect(parseAutoNext(null)).toEqual({ enabled: false, delayMs: 1200 })
    expect(parseAutoNext('not json')).toEqual({ enabled: false, delayMs: 1200 })
  })

  it('reads the first version and the current one', () => {
    expect(parseAutoNext('1')).toEqual({ enabled: true, delayMs: 1200 })
    expect(parseAutoNext('0')).toEqual({ enabled: false, delayMs: 1200 })
    expect(parseAutoNext('{"enabled":true,"delayMs":3000}')).toEqual({ enabled: true, delayMs: 3000 })
  })

  it('falls back when the stored delay is not one of the choices', () => {
    expect(parseAutoNext('{"enabled":true,"delayMs":-5}')).toEqual({ enabled: true, delayMs: 1200 })
  })

  it('formats the delay in Vietnamese', () => {
    expect(formatDelay(1200)).toBe('1,2 giây')
    expect(formatDelay(3000)).toBe('3 giây')
  })
})
