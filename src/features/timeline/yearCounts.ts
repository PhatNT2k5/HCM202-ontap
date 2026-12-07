import type { Question } from '../../data/types'

const YEAR = /\b(1[89]\d\d)\b/g

/** How many questions mention each year (in the stem or any option); a question counts once per year. */
export function countYearMentions(questions: readonly Pick<Question, 'question' | 'options'>[]): Map<number, number> {
  const counts = new Map<number, number>()
  for (const q of questions) {
    const text = [q.question, ...Object.values(q.options)].join(' ')
    const years = new Set(Array.from(text.matchAll(YEAR), (m) => Number(m[1])))
    for (const year of years) counts.set(year, (counts.get(year) ?? 0) + 1)
  }
  return counts
}

/** A year asked about this often gets the "hay thi" mark. */
export const OFTEN_ASKED = 10
