/** The app's single progress store, bound to window.localStorage. */
import { useStore } from 'zustand'
import { QUESTION_BY_ID } from '../../data/catalog'
import { PROGRESS_KEY, createProgressStore, parseProgress, type KeyValueStorage, type ProgressState } from './store'

export type { QuestionStat, QuizMode, SavedSession, SessionRecord, ProgressState } from './store'

function browserStorage(): KeyValueStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch (error) {
    // storage disabled by the browser: progress lives in memory for this visit
    console.warn('[progress] localStorage unavailable', error)
    return null
  }
}

const progress = createProgressStore({ storage: browserStorage(), knownQuestion: (id) => QUESTION_BY_ID.has(id) })

export const progressStore = progress.store

// another tab (or the old version in another tab) saved progress: pick it up instead of overwriting it
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === PROGRESS_KEY || e.key === null) progress.reload()
  })
}

export function useProgress(): ProgressState
export function useProgress<T>(selector: (state: ProgressState) => T): T
export function useProgress<T>(selector?: (state: ProgressState) => T): T | ProgressState {
  const select: (state: ProgressState) => T | ProgressState = selector ?? identity
  return useStore(progressStore, select)
}

const identity = (s: ProgressState): ProgressState => s

export function getProgress(): ProgressState {
  return progressStore.getState()
}

export const {
  recordAnswer,
  recordAnswers,
  saveSession,
  dropSession,
  addSessionRecord,
  removeFromWrong,
  setRetry,
  markClustersSeen,
  resetProgress,
  replaceProgress,
} = progress.actions

/** Turns progress from elsewhere (another device) into a valid state, like stored progress. */
export function parseForeignProgress(data: unknown): ProgressState {
  return parseProgress(JSON.stringify(data), (id) => QUESTION_BY_ID.has(id))
}
