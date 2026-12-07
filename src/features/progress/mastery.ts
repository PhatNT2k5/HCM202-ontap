/**
 * Mastery score and island level. The formulas are shown to the learner as written here
 * (see MASTERY_RULES), so keep both in step.
 *
 * FE questions and the teacher's questions both count (see MASTERY_QUESTIONS in data/catalog).
 */
import type { Question } from '../../data/types'
import type { QuestionStat } from './store'

/** weight of "the latest answer was right" vs. the overall hit rate */
export const LAST_WEIGHT = 0.7
export const RATE_WEIGHT = 0.3

/** a chapter is complete (its island cluster grows) from this chapter score */
export const CHAPTER_COMPLETE = 70

/** lower bound of levels 2…5 */
export const LEVEL_THRESHOLDS = [20, 40, 60, 80] as const

export type IslandLevel = 1 | 2 | 3 | 4 | 5

export interface LevelInfo {
  level: IslandLevel
  name: string
  min: number
  max: number
}

export const LEVELS: readonly LevelInfo[] = [
  { level: 1, name: 'Đảo trọc', min: 0, max: 19.99 },
  { level: 2, name: 'Đảo nảy mầm', min: 20, max: 39.99 },
  { level: 3, name: 'Đảo xanh', min: 40, max: 59.99 },
  { level: 4, name: 'Đảo rừng thưa', min: 60, max: 79.99 },
  { level: 5, name: 'Rừng đầy đủ', min: 80, max: 100 },
]

/** Plain-language rules, rendered in the "Cách tính điểm" panel. */
export const MASTERY_RULES = {
  question: `Mỗi câu: chưa làm = 0; đã làm = ${LAST_WEIGHT} × (lần gần nhất đúng ? 1 : 0) + ${RATE_WEIGHT} × (số lần đúng ÷ số lần làm).`,
  overall: 'Điểm thành thạo = trung bình điểm của tất cả câu (đề FE và đề của thầy) × 100, câu chưa làm tính 0.',
  chapter: `Điểm chương = trung bình điểm các câu của chương (đề FE và đề của thầy) × 100. Chương đạt từ ${CHAPTER_COMPLETE} điểm là hoàn thành.`,
  level: 'Cấp đảo: 1 dưới 20 · 2 từ 20 · 3 từ 40 · 4 từ 60 · 5 từ 80.',
} as const

/** 0–1 for one question. */
export function questionMastery(stat: QuestionStat | undefined): number {
  if (!stat || stat.attempts <= 0) return 0
  const rate = Math.min(1, Math.max(0, stat.correct / stat.attempts))
  return LAST_WEIGHT * (stat.lastCorrect ? 1 : 0) + RATE_WEIGHT * rate
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** 0–100 (two decimals) over a set of question ids; unanswered ids count 0. */
export function masteryOf(ids: readonly string[], stats: Readonly<Record<string, QuestionStat>>): number {
  if (ids.length === 0) return 0
  let sum = 0
  for (const id of ids) sum += questionMastery(stats[id])
  return round2((sum / ids.length) * 100)
}

export function levelOf(score: number): LevelInfo {
  let level: IslandLevel = 1
  LEVEL_THRESHOLDS.forEach((t, i) => {
    if (score >= t) level = (i + 2) as IslandLevel
  })
  return LEVELS[level - 1]
}

/** Points still needed to reach the next level, or null at level 5. */
export function pointsToNextLevel(score: number): number | null {
  const next = LEVEL_THRESHOLDS.find((t) => score < t)
  return next === undefined ? null : round2(next - score)
}

export interface ChapterMastery {
  chapter: number
  score: number
  /** questions answered at least once */
  done: number
  total: number
  complete: boolean
}

export interface MasterySummary {
  score: number
  level: LevelInfo
  toNextLevel: number | null
  done: number
  total: number
  chapters: ChapterMastery[]
  /** chapter ids with score ≥ CHAPTER_COMPLETE */
  completeChapters: number[]
}

export function summarizeMastery(
  questions: readonly Pick<Question, 'id' | 'chapter'>[],
  chapterIds: readonly number[],
  stats: Readonly<Record<string, QuestionStat>>,
): MasterySummary {
  const ids = questions.map((q) => q.id)
  const score = masteryOf(ids, stats)
  const chapters = chapterIds.map((chapter): ChapterMastery => {
    const inChapter = questions.filter((q) => q.chapter === chapter).map((q) => q.id)
    const s = masteryOf(inChapter, stats)
    return {
      chapter,
      score: s,
      done: inChapter.filter((id) => stats[id]).length,
      total: inChapter.length,
      complete: s >= CHAPTER_COMPLETE,
    }
  })
  return {
    score,
    level: levelOf(score),
    toNextLevel: pointsToNextLevel(score),
    done: ids.filter((id) => stats[id]).length,
    total: ids.length,
    chapters,
    completeChapters: chapters.filter((c) => c.complete).map((c) => c.chapter),
  }
}
