import { useSyncExternalStore } from 'react'
import { QUESTION_BY_ID } from '../../data/catalog'
import type { Letter } from '../../data/types'
import { readJson, removeKey, writeJson } from '../../lib/storage'

const KEY = 'hcm202:progress:v1'

export type QuizMode = 'exam' | 'chapter' | 'random' | 'mock' | 'wrong' | 'teacher'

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
  questionIds: string[]
  answers: Record<string, Letter[]>
  index: number
  startedAt: number
  /** epoch ms; only for timed mock exams */
  deadline?: number
  finished: boolean
}

export interface ProgressState {
  stats: Record<string, QuestionStat>
  /** ids answered wrong and not yet re-answered correctly */
  wrong: string[]
  sessions: SessionRecord[]
  active: Record<string, SavedSession>
}

const EMPTY: ProgressState = { stats: {}, wrong: [], sessions: [], active: {} }

function load(): ProgressState {
  const saved = { ...EMPTY, ...readJson<Partial<ProgressState>>(KEY, {}) }
  // drop ids that no longer exist after the question bank was rebuilt
  return { ...saved, wrong: saved.wrong.filter((id) => QUESTION_BY_ID.has(id)) }
}

let state: ProgressState = load()
const listeners = new Set<() => void>()

function commit(next: ProgressState): void {
  state = next
  writeJson(KEY, state)
  listeners.forEach((fn) => fn())
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useProgress(): ProgressState {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY)
}

export function getProgress(): ProgressState {
  return state
}

/** Record one graded answer: updates per-question stats and the wrong-answer list. */
export function recordAnswer(questionId: string, correct: boolean): void {
  const prev = state.stats[questionId]
  const stat: QuestionStat = {
    attempts: (prev?.attempts ?? 0) + 1,
    correct: (prev?.correct ?? 0) + (correct ? 1 : 0),
    lastCorrect: correct,
    lastAt: Date.now(),
  }
  const wrong = correct
    ? state.wrong.filter((id) => id !== questionId)
    : state.wrong.includes(questionId)
      ? state.wrong
      : [...state.wrong, questionId]
  commit({ ...state, stats: { ...state.stats, [questionId]: stat }, wrong })
}

export function recordAnswers(results: { id: string; correct: boolean }[]): void {
  const stats = { ...state.stats }
  const wrong = new Set(state.wrong)
  const now = Date.now()
  for (const { id, correct } of results) {
    const prev = stats[id]
    stats[id] = {
      attempts: (prev?.attempts ?? 0) + 1,
      correct: (prev?.correct ?? 0) + (correct ? 1 : 0),
      lastCorrect: correct,
      lastAt: now,
    }
    if (correct) wrong.delete(id)
    else wrong.add(id)
  }
  commit({ ...state, stats, wrong: [...wrong] })
}

export function saveSession(session: SavedSession): void {
  commit({ ...state, active: { ...state.active, [session.key]: session } })
}

export function dropSession(key: string): void {
  if (!state.active[key]) return
  const active = { ...state.active }
  delete active[key]
  commit({ ...state, active })
}

export function addSessionRecord(record: SessionRecord): void {
  commit({ ...state, sessions: [record, ...state.sessions].slice(0, 200) })
}

export function removeFromWrong(questionId: string): void {
  commit({ ...state, wrong: state.wrong.filter((id) => id !== questionId) })
}

export function resetProgress(): void {
  removeKey(KEY)
  commit({ ...EMPTY })
}
