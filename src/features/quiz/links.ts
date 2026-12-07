/** URLs and jumps into the quiz, shared by every page that starts or resumes a run. */
import type { Crumb } from '../../design/components/Breadcrumb'
import { PT_EXAM_ID } from '../../data/catalog'
import { href, navigate } from '../../lib/router'
import { dropSession, setRetry } from '../progress/progressStore'
import type { QuizMode, SavedSession } from '../progress/store'

export function resumeHref(s: Pick<SavedSession, 'mode' | 'examId' | 'chapter' | 'part'>): string {
  return href('/quiz', { mode: s.mode, exam: s.examId, chapter: s.chapter, part: s.part, resume: 1 })
}

/** Practise exactly these questions now, in this order ("Làm lại câu sai"). */
export function retryNow(ids: readonly string[]): void {
  setRetry(ids)
  dropSession('retry') // a half-done older retry run would otherwise be offered back
  navigate('/quiz', { mode: 'retry' })
}

/** The list a run belongs to, for the breadcrumb. */
export function parentCrumb(mode: QuizMode, examId?: string): Crumb {
  switch (mode) {
    case 'exam':
      return { label: 'Đề thi', href: href('/exams') }
    case 'chapter':
      return { label: 'Theo chương', href: href('/chapters') }
    case 'teacher':
      return { label: 'Đề của thầy', href: href('/teacher') }
    case 'mock':
      return { label: 'Thi thử', href: href('/setup', { mode: 'mock', kind: examId === PT_EXAM_ID ? 'pt' : undefined }) }
    case 'timeline':
      return { label: 'Mốc thời gian', href: href('/timeline', { tab: 'quiz' }) }
    case 'random':
      return { label: 'Trộn câu', href: href('/setup', { mode: 'random' }) }
    case 'wrong':
    case 'retry':
      return { label: 'Tổng quan', href: href('/') }
  }
}

/** Home › list › run, without repeating the list when the run carries the same name (e.g. "Thi thử"). */
export function runCrumbs(mode: QuizMode, label: string, examId?: string): Crumb[] {
  const parent = parentCrumb(mode, examId)
  const crumbs: Crumb[] = [{ label: 'HCM202', href: href('/') }, parent]
  if (label !== parent.label) crumbs.push({ label })
  return crumbs
}

export const MODE_LABEL: Record<QuizMode, string> = {
  exam: 'Luyện đề',
  chapter: 'Ôn chương',
  random: 'Trộn câu',
  mock: 'Thi thử',
  wrong: 'Ôn câu sai',
  teacher: 'Đề của thầy',
  retry: 'Làm lại câu sai',
  timeline: 'Mốc thời gian',
}
