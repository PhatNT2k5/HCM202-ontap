/** The timeline quiz sets: every dated bank question, in time order, worked out once. */
import { QUESTIONS, TEACHER_QUESTIONS } from '../../data/catalog'
import { PERIODS } from './events'
import { datedQuestions, groupByPeriod, isPeriodQuestion } from './timelineQuestions'

export interface TimelineSet {
  /** the `exam` param of a 'timeline' quiz run */
  id: string
  /** small line above the title, e.g. "1911 – 1920" */
  eyebrow: string
  title: string
  /** memory hook of the period, if the set is one */
  hook?: string
  /** question ids in time order */
  ids: string[]
}

const ITEMS = datedQuestions([...QUESTIONS, ...TEACHER_QUESTIONS])
const FRAME_IDS = ITEMS.filter(isPeriodQuestion).map((item) => item.question.id)
const PERIOD_SETS: TimelineSet[] = groupByPeriod(
  ITEMS.filter((item) => !isPeriodQuestion(item)),
  PERIODS,
)
  .filter((p) => p.total > 0)
  .map(({ period, groups }) => ({
    id: period.id,
    eyebrow: period.range,
    title: period.title,
    hook: period.hook,
    ids: groups.flatMap((g) => g.items.map((item) => item.question.id)),
  }))

/** The whole timeline in one list: the period frame first, then every period in order. */
export const TIMELINE_ALL: TimelineSet = {
  id: 'all',
  eyebrow: 'Từ 1858 đến nay',
  title: 'Cả dòng thời gian',
  ids: [...FRAME_IDS, ...PERIOD_SETS.flatMap((s) => s.ids)],
}

/** Learn the frame first, then each period. */
export const TIMELINE_SETS: TimelineSet[] = [
  ...(FRAME_IDS.length > 0 ? [{ id: 'khung', eyebrow: 'Học trước', title: 'Khung 5 giai đoạn', ids: FRAME_IDS }] : []),
  ...PERIOD_SETS,
]

export const TIMELINE_SET_BY_ID = new Map([TIMELINE_ALL, ...TIMELINE_SETS].map((s) => [s.id, s]))

export const QUESTION_TOTAL = TIMELINE_ALL.ids.length
