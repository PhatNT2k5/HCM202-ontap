/**
 * "Tự qua câu khi đúng": after a right answer in practice, move to the next question
 * by itself after a delay the learner picks. A per-browser preference, off by default,
 * shared by every quiz screen.
 */
import { useSyncExternalStore } from 'react'

const KEY = 'hcm202:auto-next'

/** delays offered in the picker, in ms */
export const AUTO_NEXT_DELAYS = [500, 800, 1200, 2000, 3000, 5000] as const
/** long enough to see the green feedback and hear the jingle */
export const DEFAULT_DELAY_MS = 1200

export interface AutoNextPref {
  enabled: boolean
  delayMs: number
}

const DEFAULT_PREF: AutoNextPref = { enabled: false, delayMs: DEFAULT_DELAY_MS }

/** Reads the stored value; also accepts the first version's plain "1" / "0". */
export function parseAutoNext(raw: string | null): AutoNextPref {
  if (raw === null) return DEFAULT_PREF
  if (raw === '1' || raw === '0') return { enabled: raw === '1', delayMs: DEFAULT_DELAY_MS }
  try {
    const data = JSON.parse(raw) as Partial<AutoNextPref>
    const delay = Number(data.delayMs)
    return {
      enabled: data.enabled === true,
      delayMs: (AUTO_NEXT_DELAYS as readonly number[]).includes(delay) ? delay : DEFAULT_DELAY_MS,
    }
  } catch {
    return DEFAULT_PREF
  }
}

function load(): AutoNextPref {
  try {
    return parseAutoNext(window.localStorage.getItem(KEY))
  } catch {
    return DEFAULT_PREF
  }
}

let pref = load()
const listeners = new Set<() => void>()

export function useAutoNext(): AutoNextPref {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => pref,
    () => DEFAULT_PREF,
  )
}

function save(next: AutoNextPref): void {
  pref = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // still applies for this visit
  }
  listeners.forEach((fn) => fn())
}

export function setAutoNext(enabled: boolean): void {
  save({ ...pref, enabled })
}

export function setAutoNextDelay(delayMs: number): void {
  save({ ...pref, delayMs })
}

/** 1200 → "1,2 giây" */
export function formatDelay(ms: number): string {
  return `${(ms / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} giây`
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
