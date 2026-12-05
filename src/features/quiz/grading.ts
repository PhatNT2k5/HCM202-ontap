import type { Letter, Question } from '../../data/types'

/** A question is right only when exactly the keyed letters are picked (no more, no fewer). */
export function isCorrect(question: Pick<Question, 'answer'>, picked: readonly Letter[] | undefined): boolean {
  if (!picked || picked.length !== question.answer.length) return false
  return question.answer.every((l) => picked.includes(l))
}

export interface SessionScore {
  total: number
  answered: number
  correct: number
  /** answered but wrong */
  wrong: number
  /** not answered; counts as wrong in the score */
  blank: number
  /** 0–100, rounded to an integer */
  percent: number
  /** 0–10, one decimal, like the FE grade */
  score10: number
}

/**
 * Scores a run. A question listed twice (a few papers print one question twice)
 * counts twice, exactly like the original paper.
 */
export function scoreSession(questions: readonly Question[], answers: Readonly<Record<string, Letter[]>>): SessionScore {
  let answered = 0
  let correct = 0
  for (const q of questions) {
    const picked = answers[q.id]
    if (!picked || picked.length === 0) continue
    answered += 1
    if (isCorrect(q, picked)) correct += 1
  }
  const total = questions.length
  return {
    total,
    answered,
    correct,
    wrong: answered - correct,
    blank: total - answered,
    percent: total ? Math.round((correct / total) * 100) : 0,
    score10: total ? Math.round((correct / total) * 100) / 10 : 0,
  }
}

/** Questions answered wrong or left blank, in run order, without repeats. */
export function missedQuestions(questions: readonly Question[], answers: Readonly<Record<string, Letter[]>>): Question[] {
  const seen = new Set<string>()
  return questions.filter((q) => {
    if (seen.has(q.id) || isCorrect(q, answers[q.id])) return false
    seen.add(q.id)
    return true
  })
}
