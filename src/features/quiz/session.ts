import {
  CHAPTER_BY_ID,
  EXAM_BY_ID,
  MOCK_DEFAULTS,
  QUESTIONS,
  QUESTION_BY_ID,
  TEACHER_ALL_ID,
  TEACHER_SET_BY_ID,
  questionsOfChapter,
} from '../../data/catalog'
import { sample, shuffle } from '../../lib/random'
import { getProgress, type QuizMode, type SavedSession } from '../progress/progressStore'

export interface QuizConfig {
  mode: QuizMode
  /** FE exam id, or the teacher set id in 'teacher' mode */
  examId?: string
  chapter?: number
  chapters?: number[]
  count?: number
  minutes?: number
  skipUncertain?: boolean
}

const MODES: QuizMode[] = ['exam', 'chapter', 'random', 'mock', 'wrong', 'teacher']

/** Modes that replay a fixed question list, so a half-done run is worth resuming. */
export function isFixedSet(mode: QuizMode): boolean {
  return mode === 'exam' || mode === 'chapter' || mode === 'teacher'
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
  return {
    mode,
    examId: params.get('exam') ?? undefined,
    chapter: num('chapter'),
    chapters: chapters.length ? chapters : undefined,
    count: num('n'),
    minutes: num('min'),
    skipUncertain: params.get('skip') === '1',
  }
}

export function sessionKey(cfg: QuizConfig): string {
  switch (cfg.mode) {
    case 'exam':
      return `exam:${cfg.examId}`
    case 'chapter':
      return `chapter:${cfg.chapter}`
    case 'teacher':
      return `teacher:${cfg.examId}`
    default:
      return cfg.mode
  }
}

export function sessionLabel(cfg: QuizConfig): string {
  switch (cfg.mode) {
    case 'exam':
      return `Đề ${EXAM_BY_ID.get(cfg.examId ?? '')?.code ?? '?'}`
    case 'chapter':
      return `Chương ${CHAPTER_BY_ID.get(cfg.chapter ?? 0)?.roman ?? '?'}`
    case 'random':
      return `Trộn ${cfg.count ?? 20} câu`
    case 'mock': {
      const exam = cfg.examId ? EXAM_BY_ID.get(cfg.examId) : undefined
      return exam ? `Thi thử ${exam.code}` : 'Thi thử'
    }
    case 'wrong':
      return 'Ôn câu sai'
    case 'teacher':
      return TEACHER_SET_BY_ID.get(cfg.examId ?? '')?.title ?? 'Đề của thầy'
  }
}

function pickIds(cfg: QuizConfig): string[] {
  switch (cfg.mode) {
    case 'exam':
      return EXAM_BY_ID.get(cfg.examId ?? '')?.questionIds ?? []
    case 'chapter':
      return shuffle(questionsOfChapter(cfg.chapter ?? 0).map((q) => q.id))
    case 'random': {
      const pool = QUESTIONS.filter(
        (q) => (!cfg.chapters || cfg.chapters.includes(q.chapter)) && (!cfg.skipUncertain || !q.uncertain),
      )
      return sample(pool, cfg.count ?? 20).map((q) => q.id)
    }
    case 'mock': {
      const exam = cfg.examId ? EXAM_BY_ID.get(cfg.examId) : undefined
      if (exam) return shuffle(exam.questionIds)
      return sample(QUESTIONS, cfg.count ?? MOCK_DEFAULTS.questions).map((q) => q.id)
    }
    case 'wrong':
      return shuffle(getProgress().wrong.filter((id) => QUESTION_BY_ID.has(id)))
    case 'teacher': {
      const ids = TEACHER_SET_BY_ID.get(cfg.examId ?? '')?.questionIds ?? []
      return cfg.examId === TEACHER_ALL_ID ? shuffle(ids) : ids
    }
  }
}

export function createSession(cfg: QuizConfig): SavedSession | null {
  const questionIds = pickIds(cfg)
  if (questionIds.length === 0) return null
  const now = Date.now()
  const minutes = cfg.minutes ?? MOCK_DEFAULTS.minutes
  return {
    key: sessionKey(cfg),
    mode: cfg.mode,
    label: sessionLabel(cfg),
    examId: cfg.examId,
    chapter: cfg.chapter,
    questionIds,
    answers: {},
    index: 0,
    startedAt: now,
    deadline: cfg.mode === 'mock' ? now + minutes * 60_000 : undefined,
    finished: false,
  }
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
