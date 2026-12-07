/** The dated bank questions shown on the "Ôn câu hỏi" tab, worked out once. */
import { QUESTIONS, TEACHER_QUESTIONS } from '../../data/catalog'
import { PERIODS } from './events'
import { datedQuestions, groupByPeriod, isPeriodQuestion } from './timelineQuestions'

const ITEMS = datedQuestions([...QUESTIONS, ...TEACHER_QUESTIONS])
export const FRAME_ITEMS = ITEMS.filter(isPeriodQuestion)
export const BY_PERIOD = groupByPeriod(
  ITEMS.filter((item) => !isPeriodQuestion(item)),
  PERIODS,
).filter((p) => p.total > 0)

export const QUESTION_TOTAL = ITEMS.length

/** Jump targets for the period chips: the frame first, then each period that has questions. */
export const QUESTION_SECTIONS: { id: string; label: string }[] = [
  ...(FRAME_ITEMS.length > 0 ? [{ id: 'khung', label: 'Khung giai đoạn' }] : []),
  ...BY_PERIOD.map((p) => ({ id: p.period.id, label: p.period.range })),
]

export const questionSectionId = (id: string) => `cau-${id}`
