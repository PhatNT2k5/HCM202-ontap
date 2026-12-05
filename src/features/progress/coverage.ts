/** Per-list progress shown on exam, chapter and teacher-set cards. */
import type { QuestionStat, SessionRecord } from './store'

export interface Coverage {
  /** distinct questions answered at least once */
  done: number
  /** of those, latest answer right */
  correct: number
  /** of those, latest answer wrong */
  wrong: number
  /** distinct questions in the list */
  total: number
}

export function coverage(ids: readonly string[], stats: Readonly<Record<string, QuestionStat>>): Coverage {
  const unique = [...new Set(ids)]
  let done = 0
  let correct = 0
  for (const id of unique) {
    const s = stats[id]
    if (!s) continue
    done += 1
    if (s.lastCorrect) correct += 1
  }
  return { done, correct, wrong: done - correct, total: unique.length }
}

/**
 * Best finished score on the 10-point scale for one FE exam, from both its practice runs
 * and its mock runs; null when it was never finished.
 */
export function bestExamScore(sessions: readonly SessionRecord[], examId: string): number | null {
  let best: number | null = null
  for (const s of sessions) {
    // a run over one part of the exam is not an exam score
    if (s.examId !== examId || (s.mode !== 'exam' && s.mode !== 'mock') || s.part !== undefined || s.total <= 0) continue
    const score = Math.round((s.correct / s.total) * 100) / 10
    if (best === null || score > best) best = score
  }
  return best
}

/** 8.5 → "8,5" */
export function formatScore10(score: number): string {
  return score.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
}
