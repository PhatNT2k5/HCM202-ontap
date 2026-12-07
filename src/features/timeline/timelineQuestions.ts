import type { Question } from '../../data/types'
import type { TimelinePeriod } from './events'

/** The date a question is about, as written in it. */
export interface QuestionDate {
  year: number
  month?: number
  day?: number
  /** e.g. "19/5/1941", "6/1919", "1913 – 1917" */
  label: string
  /** year * 10000 + month * 100 + day; a missing month or day sorts first */
  sortKey: number
}

export interface DatedQuestion {
  question: Question
  date: QuestionDate
  /** the correct option(s), joined */
  answer: string
  /** how many bank entries ask the same thing (same stem and answer) */
  repeats: number
  /** the date was read from the answer, so showing it gives the answer away */
  fromAnswer: boolean
}

export interface YearGroup {
  label: string
  items: DatedQuestion[]
}

export interface PeriodQuestions {
  period: TimelinePeriod
  groups: YearGroup[]
  total: number
}

const YEAR_PATTERN = '1[89]\\d\\d|20\\d\\d'
// optional day and month before the year, optional end year after it: "19/5/1941", "6/1919", "1913-1917", "1920 đến 1930"
const DATE = new RegExp(
  `\\b(?:(\\d{1,2})[/-])?(?:(\\d{1,2})[/-])?(${YEAR_PATTERN})\\b(?:\\s*(?:[-–]|đến(?: năm)?)\\s*(${YEAR_PATTERN})\\b)?`,
  'g',
)

/** Earliest year a question can be about: the French invasion that opens the timeline. */
const FIRST_YEAR = 1858

/** The first usable date written in `text`, or null. */
export function firstDate(text: string): QuestionDate | null {
  for (const m of text.matchAll(DATE)) {
    const year = Number(m[3])
    if (year < FIRST_YEAR) continue
    const a = m[1] === undefined ? undefined : Number(m[1])
    const b = m[2] === undefined ? undefined : Number(m[2])
    // one number before the year is a month ("6/1919"), two are day and month ("19/5/1941")
    const [day, month] = b === undefined ? [undefined, a] : [a, b]
    const validMonth = month !== undefined && month >= 1 && month <= 12 ? month : undefined
    const validDay = validMonth !== undefined && day !== undefined && day >= 1 && day <= 31 ? day : undefined
    const end = m[4] === undefined ? undefined : Number(m[4])

    const datePart = [validDay, validMonth, year].filter((n) => n !== undefined).join('/')
    const label = end !== undefined && end > year ? `${datePart} – ${end}` : datePart
    return { year, month: validMonth, day: validDay, label, sortKey: year * 10000 + (validMonth ?? 0) * 100 + (validDay ?? 0) }
  }
  return null
}

export function answerText(question: Pick<Question, 'answer' | 'options'>): string {
  return question.answer
    .map((letter) => question.options[letter] ?? '')
    .filter(Boolean)
    .join(' · ')
}

/** The date a question asks about: from its correct answer first ("vào thời gian nào?"), else from its stem. */
export function questionDate(question: Pick<Question, 'question' | 'answer' | 'options'>): QuestionDate | null {
  return datedFrom(question)?.date ?? null
}

function datedFrom(question: Pick<Question, 'question' | 'answer' | 'options'>): { date: QuestionDate; fromAnswer: boolean } | null {
  const inAnswer = firstDate(answerText(question))
  if (inAnswer) return { date: inAnswer, fromAnswer: true }
  const inStem = firstDate(question.question)
  return inStem ? { date: inStem, fromAnswer: false } : null
}

/** Questions about the periods themselves ("Giai đoạn nào ... tư tưởng ...?"): learnt first, as the frame. */
export function isPeriodQuestion(item: Pick<DatedQuestion, 'question' | 'date'>): boolean {
  const stem = item.question.question.toLowerCase()
  return item.date.label.includes('–') && stem.includes('tư tưởng') && /giai đoạn|thời kỳ/.test(stem)
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Every dated question, one entry per distinct (stem, answer), in date order. */
export function datedQuestions(questions: readonly Question[]): DatedQuestion[] {
  const byKey = new Map<string, DatedQuestion>()
  for (const question of questions) {
    const dated = datedFrom(question)
    if (!dated) continue
    const answer = answerText(question)
    const key = `${normalize(question.question)}|${normalize(answer)}`
    const seen = byKey.get(key)
    if (seen) seen.repeats += 1
    else byKey.set(key, { question, date: dated.date, answer, repeats: 1, fromAnswer: dated.fromAnswer })
  }
  // Array.prototype.sort is stable: same-date questions keep bank order
  return [...byKey.values()].sort((a, b) => a.date.sortKey - b.date.sortKey)
}

/** Files dated questions under the five periods, then under their year within each period. */
export function groupByPeriod(items: readonly DatedQuestion[], periods: readonly TimelinePeriod[]): PeriodQuestions[] {
  const byPeriod = new Map<string, DatedQuestion[]>(periods.map((p) => [p.id, []]))
  for (const item of items) {
    const period = periods.findLast((p) => p.from <= item.date.year) ?? periods[0]
    if (period) byPeriod.get(period.id)?.push(item)
  }
  return periods.map((period) => {
    const list = byPeriod.get(period.id) ?? []
    const groups: YearGroup[] = []
    for (const item of list) {
      const label = String(item.date.year)
      const last = groups.at(-1)
      if (last?.label === label) last.items.push(item)
      else groups.push({ label, items: [item] })
    }
    return { period, groups, total: list.length }
  })
}
