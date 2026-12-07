import {
  CHAPTER_BY_ID,
  EXAM_BY_ID,
  MOCK_DEFAULTS,
  PT_DEFAULTS,
  PT_EXAM_ID,
  QUESTIONS,
  QUESTION_BY_ID,
  TEACHER_ALL_ID,
  TEACHER_SETS,
  TEACHER_SET_BY_ID,
  ptPoolIds,
  questionsOfChapter,
} from '../../data/catalog'
import type { Letter } from '../../data/types'
import { sample, shuffle } from '../../lib/random'
import { TIMELINE_SET_BY_ID } from '../timeline/reviewData'
import type { ProgressState, QuizMode, SavedSession } from '../progress/store'
import { partIds } from './parts'
import { deadlineFor } from './timer'

export { formatClock } from './timer'

export interface QuizConfig {
  mode: QuizMode
  /** FE exam id, the teacher set id in 'teacher' mode, or the timeline set id in 'timeline' mode */
  examId?: string
  chapter?: number
  chapters?: number[]
  count?: number
  minutes?: number
  skipUncertain?: boolean
  /** 1-based part of an exam, chapter or teacher set (see parts.ts); absent = the whole list */
  part?: number
  /** PT mock (examId = PT_EXAM_ID): teacher sets to draw from; absent = all of them */
  sets?: string[]
}

export function isPtMock(cfg: Pick<QuizConfig, 'mode' | 'examId'>): boolean {
  return cfg.mode === 'mock' && cfg.examId === PT_EXAM_ID
}

const MODES: QuizMode[] = ['exam', 'chapter', 'random', 'mock', 'wrong', 'teacher', 'retry', 'timeline']

/** Modes that replay a fixed question list, so a half-done run is worth resuming. */
export function isFixedSet(mode: QuizMode): boolean {
  return mode === 'exam' || mode === 'chapter' || mode === 'teacher' || mode === 'timeline'
}

/** Modes whose half-done run is offered back ("Tiếp tục bài đang làm?"). */
export function isResumable(mode: QuizMode): boolean {
  return isFixedSet(mode) || mode === 'wrong' || mode === 'retry'
}

export function configFromParams(params: URLSearchParams): QuizConfig | null {
  const mode = params.get('mode') as QuizMode | null
  if (!mode || !MODES.includes(mode)) return null
  const num = (key: string): number | undefined => {
    const value = Number(params.get(key))
    return Number.isFinite(value) && value > 0 ? value : undefined
  }
  const chapters = (params.get('ch') ?? '')
    .split(',')
    .map(Number)
    .filter((n) => CHAPTER_BY_ID.has(n))
  const sets = (params.get('sets') ?? '').split(',').filter((id) => TEACHER_SETS.some((s) => s.id === id))
  return {
    mode,
    examId: params.get('exam') ?? undefined,
    chapter: num('chapter'),
    chapters: chapters.length ? chapters : undefined,
    count: num('n'),
    minutes: num('min'),
    skipUncertain: params.get('skip') === '1',
    part: isFixedSet(mode) ? num('part') : undefined,
    sets: sets.length ? sets : undefined,
  }
}

export function sessionKey(cfg: QuizConfig): string {
  // each part keeps its own half-done run next to the whole list's
  const part = cfg.part ? `:p${cfg.part}` : ''
  switch (cfg.mode) {
    case 'exam':
      return `exam:${cfg.examId}${part}`
    case 'chapter':
      return `chapter:${cfg.chapter}${part}`
    case 'teacher':
      return `teacher:${cfg.examId}${part}`
    case 'timeline':
      return `timeline:${cfg.examId}${part}`
    default:
      return cfg.mode
  }
}

/** The fixed list an exam / chapter / teacher run is drawn from, in its own order. */
export function fixedListIds(cfg: Pick<QuizConfig, 'mode' | 'examId' | 'chapter'>): string[] {
  switch (cfg.mode) {
    case 'exam':
      return EXAM_BY_ID.get(cfg.examId ?? '')?.questionIds ?? []
    case 'chapter':
      return questionsOfChapter(cfg.chapter ?? 0).map((q) => q.id)
    case 'teacher':
      return TEACHER_SET_BY_ID.get(cfg.examId ?? '')?.questionIds ?? []
    case 'timeline':
      return TIMELINE_SET_BY_ID.get(cfg.examId ?? '')?.ids ?? []
    default:
      return []
  }
}

export function sessionLabel(cfg: QuizConfig): string {
  const base = baseLabel(cfg)
  return cfg.part && isFixedSet(cfg.mode) ? `${base} · Phần ${cfg.part}` : base
}

function baseLabel(cfg: QuizConfig): string {
  switch (cfg.mode) {
    case 'exam':
      return `Đề ${EXAM_BY_ID.get(cfg.examId ?? '')?.code ?? '?'}`
    case 'chapter':
      return `Chương ${CHAPTER_BY_ID.get(cfg.chapter ?? 0)?.roman ?? '?'}`
    case 'random':
      return `Trộn ${cfg.count ?? 20} câu`
    case 'mock': {
      if (isPtMock(cfg)) return 'Thi thử PT'
      const exam = cfg.examId ? EXAM_BY_ID.get(cfg.examId) : undefined
      return exam ? `Thi thử ${exam.code}` : 'Thi thử'
    }
    case 'wrong':
      return 'Ôn câu sai'
    case 'teacher':
      return TEACHER_SET_BY_ID.get(cfg.examId ?? '')?.title ?? 'Đề của thầy'
    case 'retry':
      return 'Làm lại câu sai của bài'
    case 'timeline':
      return `Mốc thời gian: ${TIMELINE_SET_BY_ID.get(cfg.examId ?? '')?.title ?? '?'}`
  }
}

function pickIds(cfg: QuizConfig, progress: Pick<ProgressState, 'wrong' | 'retry'>): string[] {
  if (cfg.part && isFixedSet(cfg.mode)) {
    const ids = partIds(fixedListIds(cfg), cfg.part)
    // a chapter part is shuffled like a whole chapter; exam and teacher parts keep their order
    return cfg.mode === 'chapter' ? shuffle(ids) : ids
  }
  switch (cfg.mode) {
    case 'exam':
      return fixedListIds(cfg)
    case 'chapter':
      return shuffle(fixedListIds(cfg))
    case 'random': {
      const pool = QUESTIONS.filter(
        (q) => (!cfg.chapters || cfg.chapters.includes(q.chapter)) && (!cfg.skipUncertain || !q.uncertain),
      )
      return sample(pool, cfg.count ?? 20).map((q) => q.id)
    }
    case 'mock': {
      if (isPtMock(cfg)) return sample(ptPoolIds(cfg.sets), cfg.count ?? PT_DEFAULTS.questions)
      const exam = cfg.examId ? EXAM_BY_ID.get(cfg.examId) : undefined
      if (exam) return shuffle(exam.questionIds)
      return sample(QUESTIONS, cfg.count ?? MOCK_DEFAULTS.questions).map((q) => q.id)
    }
    case 'wrong':
      return shuffle(progress.wrong.filter((id) => QUESTION_BY_ID.has(id)))
    case 'teacher': {
      const ids = fixedListIds(cfg)
      return cfg.examId === TEACHER_ALL_ID ? shuffle(ids) : ids
    }
    case 'retry':
      // keep the order of the run they came from
      return (progress.retry ?? []).filter((id) => QUESTION_BY_ID.has(id))
    case 'timeline':
      // time order is the point of this mode: never shuffled
      return fixedListIds(cfg)
  }
}

export function createSession(
  cfg: QuizConfig,
  progress: Pick<ProgressState, 'wrong' | 'retry'>,
  now: number = Date.now(),
): SavedSession | null {
  const questionIds = pickIds(cfg, progress)
  if (questionIds.length === 0) return null
  return {
    key: sessionKey(cfg),
    mode: cfg.mode,
    label: sessionLabel(cfg),
    examId: cfg.examId,
    chapter: cfg.chapter,
    part: cfg.part && isFixedSet(cfg.mode) ? cfg.part : undefined,
    questionIds,
    answers: {},
    index: 0,
    startedAt: now,
    deadline:
      cfg.mode === 'mock' ? deadlineFor(now, cfg.minutes ?? (isPtMock(cfg) ? PT_DEFAULTS.minutes : MOCK_DEFAULTS.minutes)) : undefined,
    finished: false,
    flagged: [],
  }
}

export type StartPlan =
  | { kind: 'invalid' }
  | { kind: 'empty'; config: QuizConfig }
  | { kind: 'prompt'; config: QuizConfig; saved: SavedSession }
  | { kind: 'play'; config: QuizConfig; session: SavedSession; fresh: boolean }
  | { kind: 'result'; config: QuizConfig; session: SavedSession }

/**
 * What opening a quiz URL does:
 * - `result=1` (set when a run ends) and that run is still stored → show its result again;
 * - `resume=1` (set once a run starts, so a reload lands here) → continue the saved run;
 * - a saved, untouched fixed set → reuse it silently;
 * - a saved run with answers in a resumable mode → ask "Tiếp tục bài đang làm?";
 * - otherwise a fresh run.
 */
export function planStart(params: URLSearchParams, progress: ProgressState, now: number = Date.now()): StartPlan {
  const config = configFromParams(params)
  if (!config) return { kind: 'invalid' }
  const saved = progress.active[sessionKey(config)]
  // a finished run is kept until the next run of the same list, so reloading the result page shows it again
  if (params.get('result') === '1' && saved?.finished) return { kind: 'result', config, session: saved }
  const resumable = saved !== undefined && !saved.finished
  const hasAnswers = Object.keys(saved?.answers ?? {}).length > 0
  if (resumable && (params.get('resume') === '1' || (isFixedSet(config.mode) && !hasAnswers))) {
    return { kind: 'play', config, session: saved, fresh: false }
  }
  if (resumable && hasAnswers && isResumable(config.mode)) return { kind: 'prompt', config, saved }
  const fresh = createSession(config, progress, now)
  return fresh ? { kind: 'play', config, session: fresh, fresh: true } : { kind: 'empty', config }
}

/** Selecting an option: single-answer questions replace, multi-answer questions toggle. */
export function toggleLetter(current: readonly Letter[], letter: Letter, multi: boolean): Letter[] {
  if (!multi) return [letter]
  return current.includes(letter) ? current.filter((l) => l !== letter) : [...current, letter].sort()
}

/** Mark / unmark a question to come back to. */
export function toggleFlag(session: SavedSession, questionId: string): SavedSession {
  const flagged = session.flagged ?? []
  return {
    ...session,
    flagged: flagged.includes(questionId) ? flagged.filter((id) => id !== questionId) : [...flagged, questionId],
  }
}
