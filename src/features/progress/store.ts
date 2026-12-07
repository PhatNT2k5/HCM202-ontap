/**
 * Learner progress, persisted in localStorage under the key app v1 used, in v1's exact shape.
 *
 * Compatibility rules (both ways, so rolling back to v1 never loses data):
 * - the stored JSON is the plain state object, not zustand's `{ state, version }` wrapper;
 * - new fields are optional and ignored by v1 (`retry`, `seenClusters`, `SavedSession.flagged`, `part`, `round`, `partIds`, `firstAnswers`);
 * - fields this version does not know are kept as they are.
 */
import { useStore } from 'zustand'
import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Letter } from '../../data/types'

export const PROGRESS_KEY = 'hcm202:progress:v1'

export type QuizMode = 'exam' | 'chapter' | 'random' | 'mock' | 'wrong' | 'teacher' | 'retry' | 'timeline'

export interface QuestionStat {
  attempts: number
  correct: number
  lastCorrect: boolean
  lastAt: number
}

export interface SessionRecord {
  id: string
  mode: QuizMode
  label: string
  examId?: string
  chapter?: number
  /** v2: the part of the list this run covered (see quiz/parts.ts) */
  part?: number
  total: number
  correct: number
  answered: number
  durationSec: number
  finishedAt: number
}

export interface SavedSession {
  key: string
  mode: QuizMode
  label: string
  examId?: string
  chapter?: number
  /** v2: 1-based part of the exam / chapter / teacher set; absent = the whole list */
  part?: number
  questionIds: string[]
  answers: Record<string, Letter[]>
  index: number
  startedAt: number
  /** epoch ms; only for timed mock exams */
  deadline?: number
  finished: boolean
  /** v2: questions the learner marked to come back to */
  flagged?: string[]
  /** v2, part runs: 2+ while re-doing the questions still wrong (see quiz/rounds.ts) */
  round?: number
  /** v2, part runs from round 2: every question of the part */
  partIds?: string[]
  /** v2, part runs from round 2: the answers of the first round, used for the score */
  firstAnswers?: Record<string, Letter[]>
}

export interface ProgressState {
  stats: Record<string, QuestionStat>
  /** ids answered wrong and not yet re-answered correctly */
  wrong: string[]
  /** newest first, at most MAX_SESSIONS */
  sessions: SessionRecord[]
  active: Record<string, SavedSession>
  /** v2: missed questions of the last finished run, for "Làm lại câu sai" */
  retry?: string[]
  /** v2: island clusters (chapter ids) whose grow-in animation has been shown */
  seenClusters?: number[]
}

export const MAX_SESSIONS = 200

export const EMPTY_PROGRESS: ProgressState = { stats: {}, wrong: [], sessions: [], active: {} }

/** The subset of the Storage API the store needs; injectable for tests. */
export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/**
 * Parses stored JSON into a valid state. Broken or foreign data never crashes the app:
 * a field of the wrong type falls back to empty, everything else is kept.
 */
export function parseProgress(raw: string | null, knownQuestion: (id: string) => boolean): ProgressState {
  if (!raw) return { ...EMPTY_PROGRESS }
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch (error) {
    console.warn('[progress] stored progress is not valid JSON; starting empty', error)
    return { ...EMPTY_PROGRESS }
  }
  if (!isRecord(data)) return { ...EMPTY_PROGRESS }
  const state = { ...data } as unknown as ProgressState
  state.stats = isRecord(data.stats) ? (data.stats as ProgressState['stats']) : {}
  state.sessions = Array.isArray(data.sessions) ? (data.sessions as SessionRecord[]) : []
  state.active = isRecord(data.active) ? (data.active as ProgressState['active']) : {}
  // as in v1: drop ids that no longer exist after the question bank was rebuilt
  state.wrong = Array.isArray(data.wrong) ? (data.wrong as string[]).filter(knownQuestion) : []
  if (data.retry !== undefined) state.retry = Array.isArray(data.retry) ? (data.retry as string[]).filter(knownQuestion) : []
  return state
}

export interface ProgressActions {
  /** One graded answer: per-question stats and the wrong-answer list. */
  recordAnswer(questionId: string, correct: boolean): void
  /** Many graded answers at once (mock exam submit). */
  recordAnswers(results: readonly { id: string; correct: boolean }[]): void
  saveSession(session: SavedSession): void
  dropSession(key: string): void
  addSessionRecord(record: SessionRecord): void
  removeFromWrong(questionId: string): void
  setRetry(ids: readonly string[]): void
  markClustersSeen(chapters: readonly number[]): void
  resetProgress(): void
  /** Swap in a whole state (merged progress from another device). */
  replaceProgress(next: ProgressState): void
}

export type ProgressStore = StoreApi<ProgressState>

function nextStat(prev: QuestionStat | undefined, correct: boolean, now: number): QuestionStat {
  return {
    attempts: (prev?.attempts ?? 0) + 1,
    correct: (prev?.correct ?? 0) + (correct ? 1 : 0),
    lastCorrect: correct,
    lastAt: now,
  }
}

export interface ProgressStoreOptions {
  storage: KeyValueStorage | null
  knownQuestion: (id: string) => boolean
  now?: () => number
}

/** Creates a store bound to one storage; the app uses a single instance, tests make their own. */
export function createProgressStore({ storage, knownQuestion, now = Date.now }: ProgressStoreOptions): {
  store: ProgressStore
  actions: ProgressActions
  /** re-read storage, e.g. after another tab wrote to it */
  reload: () => void
} {
  const read = (): string | null => {
    try {
      return storage?.getItem(PROGRESS_KEY) ?? null
    } catch (error) {
      console.warn('[progress] cannot read storage', error)
      return null
    }
  }
  const store = createStore<ProgressState>()(() => parseProgress(read(), knownQuestion))

  let writing = false
  store.subscribe((state) => {
    if (!storage || writing) return
    try {
      storage.setItem(PROGRESS_KEY, JSON.stringify(state))
    } catch (error) {
      // quota or private mode: progress still works for this visit
      console.warn('[progress] cannot save progress', error)
    }
  })

  const set = (patch: Partial<ProgressState>) => store.setState(patch)
  const get = () => store.getState()

  const actions: ProgressActions = {
    recordAnswer(questionId, correct) {
      const s = get()
      const wrong = correct
        ? s.wrong.filter((id) => id !== questionId)
        : s.wrong.includes(questionId)
          ? s.wrong
          : [...s.wrong, questionId]
      set({ stats: { ...s.stats, [questionId]: nextStat(s.stats[questionId], correct, now()) }, wrong })
    },
    recordAnswers(results) {
      const s = get()
      const stats = { ...s.stats }
      const wrong = new Set(s.wrong)
      const at = now()
      for (const { id, correct } of results) {
        stats[id] = nextStat(stats[id], correct, at)
        if (correct) wrong.delete(id)
        else wrong.add(id)
      }
      set({ stats, wrong: [...wrong] })
    },
    saveSession(session) {
      set({ active: { ...get().active, [session.key]: session } })
    },
    dropSession(key) {
      const active = get().active
      if (!active[key]) return
      const next = { ...active }
      delete next[key]
      set({ active: next })
    },
    addSessionRecord(record) {
      set({ sessions: [record, ...get().sessions].slice(0, MAX_SESSIONS) })
    },
    removeFromWrong(questionId) {
      set({ wrong: get().wrong.filter((id) => id !== questionId) })
    },
    setRetry(ids) {
      set({ retry: [...new Set(ids)] })
    },
    markClustersSeen(chapters) {
      const seen = new Set([...(get().seenClusters ?? []), ...chapters])
      set({ seenClusters: [...seen].sort((a, b) => a - b) })
    },
    resetProgress() {
      try {
        storage?.removeItem(PROGRESS_KEY)
      } catch (error) {
        console.warn('[progress] cannot clear storage', error)
      }
      writing = true // do not write the empty state back: the key stays absent, like v1
      store.setState({ ...EMPTY_PROGRESS }, true)
      writing = false
    },
    replaceProgress(next) {
      store.setState(next, true)
    },
  }

  const reload = () => {
    writing = true
    store.setState(parseProgress(read(), knownQuestion), true)
    writing = false
  }

  return { store, actions, reload }
}

export function useProgressFrom(store: ProgressStore): ProgressState {
  return useStore(store)
}
