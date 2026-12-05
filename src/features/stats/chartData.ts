/** Pure data for the charts on the stats page; the components only draw it. */
import type { Chapter } from '../../data/types'
import { coverage } from '../progress/coverage'
import type { ChapterMastery } from '../progress/mastery'
import type { QuestionStat, SessionRecord } from '../progress/store'

export interface ChapterPoint {
  chapter: number
  roman: string
  title: string
  /** mastery score, 0–100 */
  mastery: number
  /** share of the chapter's questions answered at least once, 0–100 */
  covered: number
  correct: number
  wrong: number
  /** never answered */
  blank: number
  total: number
}

export function chapterPoints(
  chapters: readonly Pick<Chapter, 'id' | 'roman' | 'title'>[],
  mastery: readonly ChapterMastery[],
  idsOf: (chapter: number) => readonly string[],
  stats: Readonly<Record<string, QuestionStat>>,
): ChapterPoint[] {
  return chapters.map((ch) => {
    const c = coverage(idsOf(ch.id), stats)
    return {
      chapter: ch.id,
      roman: ch.roman,
      title: ch.title,
      mastery: mastery.find((m) => m.chapter === ch.id)?.score ?? 0,
      covered: c.total ? Math.round((c.done / c.total) * 1000) / 10 : 0,
      correct: c.correct,
      wrong: c.wrong,
      blank: c.total - c.done,
      total: c.total,
    }
  })
}

export interface DayPoint {
  /** local date, YYYY-MM-DD */
  key: string
  /** midnight of that day, epoch ms */
  start: number
  answered: number
  correct: number
  runs: number
}

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Questions answered per local day over the last `days` days (today last), from finished runs. */
export function dailyActivity(sessions: readonly SessionRecord[], now: number, days = 14): DayPoint[] {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const out: DayPoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    out.push({ key: dayKey(d), start: d.getTime(), answered: 0, correct: 0, runs: 0 })
  }
  const byKey = new Map(out.map((p) => [p.key, p]))
  for (const s of sessions) {
    const p = byKey.get(dayKey(new Date(s.finishedAt)))
    if (!p) continue
    p.answered += Math.max(0, s.answered)
    p.correct += Math.max(0, s.correct)
    p.runs += 1
  }
  return out
}

/** A round axis top (1, 2, 5 × 10ⁿ steps) and its ticks, for a y axis starting at 0. */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1]
  const rough = max / count
  const mag = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= rough) ?? 10 * mag
  const ticks: number[] = []
  for (let v = 0; v < max + step; v += step) ticks.push(v)
  return ticks
}
