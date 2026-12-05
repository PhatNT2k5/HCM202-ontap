/**
 * Badges ("Thành tích") and focus points ("Cần cải thiện") for the right-hand panel.
 * Everything is derived from stored progress; nothing is invented.
 */
import type { Exam, Question } from '../../data/types'
import { CHAPTER_COMPLETE, type ChapterMastery } from './mastery'
import type { ProgressState } from './store'

/** a mock exam must have at least this many questions to earn the "≥ 8 điểm" badge */
export const MOCK_BADGE_MIN_QUESTIONS = 30
export const MOCK_BADGE_SCORE = 8
export const STREAK_DAYS = 3

export type BadgeId = 'half-bank' | 'full-bank' | 'own-exam' | 'mock-8' | 'clean-wrong' | 'streak-3'

export interface Badge {
  id: BadgeId
  title: string
  /** how it is earned, shown in the tooltip / panel */
  rule: string
  achieved: boolean
  /** progress towards it, e.g. 120 of 259 */
  current: number
  target: number
}

/** Local calendar day, e.g. "2026-12-05". */
export function dayKey(epochMs: number): string {
  const d = new Date(epochMs)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Longest run of consecutive local days with any study activity. */
export function longestStreak(timestamps: readonly number[]): number {
  const days = [...new Set(timestamps.filter((t) => Number.isFinite(t) && t > 0).map(dayKey))].sort()
  let best = 0
  let run = 0
  let prev: number | null = null
  for (const key of days) {
    const [y, m, d] = key.split('-').map(Number)
    const dayIndex = Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
    run = prev !== null && dayIndex === prev + 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = dayIndex
  }
  return best
}

function activityTimestamps(p: ProgressState): number[] {
  return [...Object.values(p.stats).map((s) => s.lastAt), ...p.sessions.map((s) => s.finishedAt)]
}

export function computeBadges(feQuestions: readonly Pick<Question, 'id'>[], exams: readonly Exam[], p: ProgressState): Badge[] {
  const total = feQuestions.length
  const half = Math.ceil(total / 2)
  const done = feQuestions.filter((q) => p.stats[q.id]).length

  // best exam: largest share of its (distinct) questions whose latest answer is right
  let bestExamRight = 0
  let bestExamTotal = 1
  for (const exam of exams) {
    const ids = [...new Set(exam.questionIds)]
    const right = ids.filter((id) => p.stats[id]?.lastCorrect).length
    if (right / ids.length > bestExamRight / bestExamTotal) {
      bestExamRight = right
      bestExamTotal = ids.length
    }
  }

  const bestMock = p.sessions
    .filter((s) => s.mode === 'mock' && s.total >= MOCK_BADGE_MIN_QUESTIONS)
    .reduce((best, s) => Math.max(best, (s.correct / s.total) * 10), 0)

  const everWrong = Object.values(p.stats).some((s) => s.correct < s.attempts)
  const streak = longestStreak(activityTimestamps(p))

  return [
    {
      id: 'half-bank',
      title: 'Phủ nửa ngân hàng',
      rule: `Làm ít nhất ${half}/${total} câu FE`,
      achieved: done >= half,
      current: Math.min(done, half),
      target: half,
    },
    {
      id: 'full-bank',
      title: 'Phủ toàn bộ',
      rule: `Làm đủ ${total} câu FE`,
      achieved: done >= total,
      current: done,
      target: total,
    },
    {
      id: 'own-exam',
      title: 'Thuộc một đề',
      rule: 'Mọi câu của một đề FE đều đúng ở lần trả lời gần nhất',
      achieved: bestExamRight === bestExamTotal && bestExamRight > 0,
      current: bestExamRight,
      target: bestExamTotal,
    },
    {
      id: 'mock-8',
      title: `Thi thử ≥ ${MOCK_BADGE_SCORE}`,
      rule: `Một bài thi thử từ ${MOCK_BADGE_MIN_QUESTIONS} câu trở lên đạt ${MOCK_BADGE_SCORE} điểm`,
      achieved: bestMock >= MOCK_BADGE_SCORE,
      current: Math.round(bestMock * 10) / 10,
      target: MOCK_BADGE_SCORE,
    },
    {
      id: 'clean-wrong',
      title: 'Sạch câu sai',
      rule: 'Đã từng làm sai, và ôn lại đến khi danh sách câu sai trống',
      achieved: everWrong && p.wrong.length === 0,
      current: everWrong ? Math.max(0, 1 - p.wrong.length) : 0,
      target: 1,
    },
    {
      id: 'streak-3',
      title: `${STREAK_DAYS} ngày liên tiếp`,
      rule: `Ôn bài ${STREAK_DAYS} ngày liền nhau`,
      achieved: streak >= STREAK_DAYS,
      current: Math.min(streak, STREAK_DAYS),
      target: STREAK_DAYS,
    },
  ]
}

export interface WeakChapter {
  chapter: number
  score: number
}

/** Up to `limit` started chapters below the completion score, weakest first. */
export function weakChapters(chapters: readonly ChapterMastery[], limit = 2): WeakChapter[] {
  return chapters
    .filter((c) => c.done > 0 && !c.complete && c.score < CHAPTER_COMPLETE)
    .sort((a, b) => a.score - b.score || a.chapter - b.chapter)
    .slice(0, limit)
    .map((c) => ({ chapter: c.chapter, score: c.score }))
}

export interface FrequentMistake {
  id: string
  misses: number
  attempts: number
}

/** Questions missed at least `minMisses` times and still on the wrong list, most missed first. */
export function frequentMistakes(p: ProgressState, known: (id: string) => boolean, limit = 3, minMisses = 2): FrequentMistake[] {
  const stillWrong = new Set(p.wrong)
  return Object.entries(p.stats)
    .filter(([id, s]) => known(id) && stillWrong.has(id) && s.attempts - s.correct >= minMisses)
    .map(([id, s]) => ({ id, misses: s.attempts - s.correct, attempts: s.attempts, lastAt: s.lastAt }))
    .sort((a, b) => b.misses - a.misses || b.lastAt - a.lastAt)
    .slice(0, limit)
    .map(({ id, misses, attempts }) => ({ id, misses, attempts }))
}
