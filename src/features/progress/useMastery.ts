import { useMemo } from 'react'
import { CHAPTERS, EXAMS, MASTERY_QUESTIONS, QUESTIONS, QUESTION_BY_ID } from '../../data/catalog'
import { computeBadges, frequentMistakes, weakChapters } from './achievements'
import { summarizeMastery, type MasterySummary } from './mastery'
import { getProgress, useProgress } from './progressStore'

const CHAPTER_IDS = CHAPTERS.map((c) => c.id)

/** Mastery score right now, outside React (e.g. when a run opens). */
export function masteryNow(): number {
  return summarizeMastery(MASTERY_QUESTIONS, CHAPTER_IDS, getProgress().stats).score
}

/** Mastery of the FE bank plus the teacher's questions, recomputed only when answer stats change. */
export function useMastery(): MasterySummary {
  const stats = useProgress((p) => p.stats)
  return useMemo(() => summarizeMastery(MASTERY_QUESTIONS, CHAPTER_IDS, stats), [stats])
}

/** Everything the "Thành tích / Cần cải thiện" panel shows. */
export function useInsights() {
  const progress = useProgress()
  const summary = useMastery()
  return useMemo(
    () => ({
      badges: computeBadges(QUESTIONS, EXAMS, progress),
      weak: weakChapters(summary.chapters),
      mistakes: frequentMistakes(progress, (id) => QUESTION_BY_ID.has(id)),
    }),
    [progress, summary],
  )
}
