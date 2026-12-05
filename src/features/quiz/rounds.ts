/**
 * Rounds inside a part: when the last question of a part is done and some answers are wrong
 * (or blank), the run goes on with a new round of just those questions, until every one is right.
 * Only then does the part end as "hoàn thành". The first round's answers are kept for the score.
 */
import type { Letter, Question } from '../../data/types'
import { shuffle } from '../../lib/random'
import type { SavedSession } from '../progress/store'
import { missedQuestions } from './grading'

/** Part runs repeat wrong questions; whole lists, mixes and mock exams end after one pass. */
export function repeatsUntilRight(s: Pick<SavedSession, 'mode' | 'part'>): boolean {
  return s.part !== undefined && s.mode !== 'mock'
}

/** 1 for the first pass through the part. */
export const roundOf = (s: Pick<SavedSession, 'round'>): number => s.round ?? 1

/** The questions of this round still not answered right. */
export function missedIds(questions: readonly Question[], answers: Readonly<Record<string, Letter[]>>): string[] {
  return missedQuestions(questions, answers).map((q) => q.id)
}

/** The next round: only `missed`, in a new order, with fresh answers. */
export function nextRound(session: SavedSession, missed: readonly string[], order: (ids: readonly string[]) => string[] = shuffle): SavedSession {
  return {
    ...session,
    round: roundOf(session) + 1,
    partIds: session.partIds ?? session.questionIds,
    firstAnswers: session.firstAnswers ?? session.answers,
    questionIds: order(missed),
    answers: {},
    index: 0,
  }
}

/** What a result is scored on: the whole part, as answered the first time through. */
export function scoredRun(session: Pick<SavedSession, 'questionIds' | 'answers' | 'partIds' | 'firstAnswers'>): {
  ids: string[]
  answers: Record<string, Letter[]>
} {
  return { ids: session.partIds ?? session.questionIds, answers: session.firstAnswers ?? session.answers }
}
