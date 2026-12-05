/**
 * Pure rules of a running quiz: what a key press means, what a pick does, how a question
 * shows in the navigator and what gets stored when the run ends. The React screen only wires these up.
 */
import type { Letter, Question } from '../../data/types'
import { LETTERS } from '../../data/types'
import type { SavedSession, SessionRecord } from '../progress/store'
import { isCorrect, missedQuestions, scoreSession, type SessionScore } from './grading'
import { repeatsUntilRight, roundOf, scoredRun } from './rounds'
import { toggleLetter } from './session'

export type KeyAction =
  | { kind: 'pick'; letter: Letter }
  | { kind: 'primary' }
  | { kind: 'prev' }
  | { kind: 'next' }
  | { kind: 'image' }
  | { kind: 'explain' }
  | { kind: 'flag' }
  | { kind: 'autoNext' }

export interface KeyInput {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  /** tag name of the focused element */
  targetTag?: string
  /** the focused element is a link or a control that keeps its own Enter */
  targetHandlesEnter?: boolean
}

/** 1–4 or A–D choose, Enter confirms / moves on, ←/→ move, I image, G explanation, F flag, N auto-advance. */
export function keyAction(e: KeyInput): KeyAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null
  if (e.targetTag && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.targetTag)) return null
  const byNumber = ['1', '2', '3', '4'].indexOf(e.key)
  if (byNumber >= 0) return { kind: 'pick', letter: LETTERS[byNumber] }
  const upper = e.key.length === 1 ? e.key.toUpperCase() : e.key
  if ((LETTERS as readonly string[]).includes(upper)) return { kind: 'pick', letter: upper as Letter }
  switch (upper) {
    case 'Enter':
      return e.targetHandlesEnter ? null : { kind: 'primary' }
    case 'ArrowRight':
      return { kind: 'next' }
    case 'ArrowLeft':
      return { kind: 'prev' }
    case 'I':
      return { kind: 'image' }
    case 'G':
      return { kind: 'explain' }
    case 'F':
      return { kind: 'flag' }
    case 'N':
      return { kind: 'autoNext' }
    default:
      return null
  }
}

/** A pick during a mock exam: change the stored answer, nothing is graded. */
export function mockPick(
  answers: Readonly<Record<string, Letter[]>>,
  question: Pick<Question, 'id' | 'answer'>,
  letter: Letter,
): Record<string, Letter[]> {
  const next = toggleLetter(answers[question.id] ?? [], letter, question.answer.length > 1)
  const out = { ...answers }
  if (next.length) out[question.id] = next
  else delete out[question.id]
  return out
}

export type NavState = 'blank' | 'answered' | 'correct' | 'wrong'

/** In a mock exam right/wrong stays hidden until the end. */
export function navState(question: Pick<Question, 'id' | 'answer'>, answers: Readonly<Record<string, Letter[]>>, isMock: boolean): NavState {
  const picked = answers[question.id]
  if (!picked || picked.length === 0) return 'blank'
  if (isMock) return 'answered'
  return isCorrect(question, picked) ? 'correct' : 'wrong'
}

export const NAV_STATE_TEXT: Record<NavState, string> = {
  blank: 'chưa làm',
  answered: 'đã chọn',
  correct: 'đúng',
  wrong: 'sai',
}

export type FinishReason = 'done' | 'timeout' | 'quit'

export interface QuizResult {
  session: SavedSession
  /** every question of the run (the whole part, also after rounds of re-doing wrong ones) */
  questions: Question[]
  /** the answers the score counts: the first time through */
  answers: Record<string, Letter[]>
  score: SessionScore
  durationSec: number
  reason: FinishReason
  /** passes through the part: 1, or more when wrong questions had to be re-done */
  rounds: number
  /** a part run that ended with every question answered right */
  cleared: boolean
}

/** `questions`: the questions of `scoredRun(session).ids`, in that order. */
export function buildResult(session: SavedSession, questions: Question[], now: number, reason: FinishReason): QuizResult {
  const { answers } = scoredRun(session)
  const byId = new Map(questions.map((q) => [q.id, q]))
  const lastRound = session.questionIds.map((id) => byId.get(id)).filter((q): q is Question => q !== undefined)
  return {
    session,
    questions,
    answers,
    score: scoreSession(questions, answers),
    durationSec: Math.max(0, Math.round((now - session.startedAt) / 1000)),
    reason,
    rounds: roundOf(session),
    cleared: repeatsUntilRight(session) && reason === 'done' && missedQuestions(lastRound, session.answers).length === 0,
  }
}

export function recordOf(result: QuizResult, now: number): SessionRecord {
  const { session, score } = result
  return {
    id: `${session.key}-${session.startedAt}`,
    mode: session.mode,
    label: session.label,
    examId: session.examId,
    chapter: session.chapter,
    part: session.part,
    total: score.total,
    correct: score.correct,
    answered: score.answered,
    durationSec: result.durationSec,
    finishedAt: now,
  }
}

/** Answers a mock exam stores when it is submitted (blank questions are not attempts). */
export function mockAnswerResults(questions: readonly Question[], answers: Readonly<Record<string, Letter[]>>): { id: string; correct: boolean }[] {
  const seen = new Set<string>()
  const out: { id: string; correct: boolean }[] = []
  for (const q of questions) {
    const picked = answers[q.id]
    if (!picked || picked.length === 0 || seen.has(q.id)) continue
    seen.add(q.id)
    out.push({ id: q.id, correct: isCorrect(q, picked) })
  }
  return out
}

export function formatDuration(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = sec % 60
  if (h) return `${h} giờ ${m} phút`
  return m ? `${m} phút ${s} giây` : `${s} giây`
}
