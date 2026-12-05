/**
 * "Tự qua câu khi đúng": after a right answer in practice, move to the next question
 * by itself. A per-browser preference, off by default, shared by every quiz screen.
 */
import { useSyncExternalStore } from 'react'

const KEY = 'hcm202:auto-next'

/** long enough to see the green feedback and hear the jingle */
export const AUTO_NEXT_DELAY_MS = 1200

function load(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

let enabled = load()
const listeners = new Set<() => void>()

export function useAutoNext(): boolean {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => enabled,
    () => false,
  )
}

export function setAutoNext(next: boolean): void {
  enabled = next
  try {
    window.localStorage.setItem(KEY, next ? '1' : '0')
  } catch {
    // still applies for this visit
  }
  listeners.forEach((fn) => fn())
}

/**
 * Whether to move on by itself: only right after the learner graded this very question
 * correctly (not when coming back to an old one), never in a mock exam or on the last question.
 */
export function shouldAutoAdvance(s: {
  enabled: boolean
  isMock: boolean
  isLast: boolean
  correct: boolean
  justGradedId: string | null
  questionId: string
}): boolean {
  return s.enabled && !s.isMock && !s.isLast && s.correct && s.justGradedId === s.questionId
}
