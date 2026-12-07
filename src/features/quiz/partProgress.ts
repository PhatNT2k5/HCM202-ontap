/**
 * Where each part of a list stands, so the part chips and the list's main button agree:
 * a part is done ("hoàn thành") once every question in it has been answered right,
 * and the main button always leads to the first part that is not.
 */
import { href } from '../../lib/router'
import { coverage, type Coverage } from '../progress/coverage'
import type { ProgressState, SavedSession } from '../progress/store'
import { resumeHref } from './links'
import { splitParts, type Part } from './parts'
import { roundOf } from './rounds'
import { sessionKey } from './session'

export interface ListRef {
  mode: 'exam' | 'chapter' | 'teacher' | 'timeline'
  examId?: string
  chapter?: number
}

export interface PartState {
  part: Part
  coverage: Coverage
  /** every question of the part answered, and the latest answer to each is right */
  done: boolean
  /** an unfinished run of this part worth resuming (answers given, or past round 1) */
  saved: SavedSession | null
  /** answered in the saved run's current round */
  answered: number
  round: number
}

export function partStates(list: ListRef, ids: readonly string[], progress: Pick<ProgressState, 'stats' | 'active'>): PartState[] {
  return splitParts(ids).map((part) => {
    const c = coverage(part.ids, progress.stats)
    const run = progress.active[sessionKey({ ...list, part: part.index })]
    const live = run && !run.finished ? run : null
    const answered = live ? Object.keys(live.answers).length : 0
    const round = live ? roundOf(live) : 1
    return {
      part,
      coverage: c,
      done: c.total > 0 && c.done === c.total && c.wrong === 0,
      saved: live && (answered > 0 || round > 1) ? live : null,
      answered,
      round,
    }
  })
}

export function partHref(list: ListRef, s: PartState): string {
  return s.saved ? resumeHref(s.saved) : href('/quiz', { mode: list.mode, exam: list.examId, chapter: list.chapter, part: s.part.index })
}

/** "đang làm 3/18", "vòng 2 · 1/4" */
export function runText(s: Pick<PartState, 'answered' | 'round' | 'saved'>): string {
  if (!s.saved) return ''
  const of = `${s.answered}/${s.saved.questionIds.length}`
  return s.round > 1 ? `vòng ${s.round} · ${of}` : of
}

/** The part to study next: the first one not done yet; null once all are. */
export function nextPart(states: readonly PartState[]): PartState | null {
  return states.find((s) => !s.done) ?? null
}

export interface ListAction {
  href: string
  label: string
  /** a run is in progress behind this link */
  resumes: boolean
}

export interface ListPlan {
  /** the list's main button */
  main: ListAction
  /** the other way in: the whole list in one run (null when the main button is that already) */
  whole: ListAction | null
  partsDone: number
  partCount: number
}

/**
 * The main button of an exam / chapter / teacher set. A list cut into parts goes part by part:
 * to the first part not done (resuming its run), and to the whole list once every part is done.
 * A short list, not cut into parts, is one run.
 */
export function listPlan(
  list: ListRef,
  ids: readonly string[],
  progress: Pick<ProgressState, 'stats' | 'active'>,
  words: { start: string; again: string; unit: string },
): ListPlan {
  const wholeRun = progress.active[sessionKey(list)]
  const wholeAnswered = wholeRun && !wholeRun.finished ? Object.keys(wholeRun.answers).length : 0
  const wholeAction: ListAction =
    wholeAnswered > 0
      ? { href: resumeHref(wholeRun), label: `Làm tiếp lượt cả ${words.unit} ${wholeAnswered}/${wholeRun.questionIds.length}`, resumes: true }
      : { href: href('/quiz', { mode: list.mode, exam: list.examId, chapter: list.chapter }), label: words.start, resumes: false }

  const states = partStates(list, ids, progress)
  if (states.length < 2) {
    return { main: { ...wholeAction, label: wholeAnswered > 0 ? `Làm tiếp ${wholeAnswered}/${wholeRun.questionIds.length}` : words.start }, whole: null, partsDone: 0, partCount: 0 }
  }
  const partsDone = states.filter((s) => s.done).length
  const next = nextPart(states)
  if (!next) {
    const again = wholeAnswered > 0 ? wholeAction : { ...wholeAction, label: words.again }
    return { main: again, whole: null, partsDone, partCount: states.length }
  }
  const n = next.part.index
  const main: ListAction = next.saved
    ? { href: partHref(list, next), label: `Làm tiếp Phần ${n} · ${runText(next)}`, resumes: true }
    : { href: partHref(list, next), label: partsDone > 0 || n > 1 ? `Học tiếp Phần ${n}/${states.length}` : `Học Phần 1/${states.length}`, resumes: false }
  const whole = wholeAnswered > 0 ? wholeAction : { ...wholeAction, label: `Làm cả ${ids.length} câu một lượt` }
  return { main, whole, partsDone, partCount: states.length }
}
