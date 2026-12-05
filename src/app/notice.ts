/**
 * The green strip at the bottom of every page shows one message, picked from real state
 * in this order: app update → offline ready → running mock exam → unfinished run → wrong answers waiting →
 * a chapter close to complete → first visit → points to the next island level.
 */
import { CHAPTER_COMPLETE, type MasterySummary } from '../features/progress/mastery'
import type { ProgressState } from '../features/progress/store'
import { resumeHref } from '../features/quiz/links'
import { roundOf } from '../features/quiz/rounds'
import { href } from '../lib/router'

export type NoticeAction = { kind: 'link'; label: string; href: string } | { kind: 'update'; label: string }

export interface Notice {
  id: 'update' | 'offline' | 'mock' | 'resume' | 'wrong' | 'chapter' | 'welcome' | 'level' | 'top'
  text: string
  action?: NoticeAction
}

export interface NoticeInput {
  needRefresh: boolean
  /** the service worker just finished caching the app (shown once, briefly) */
  offlineReady: boolean
  progress: Pick<ProgressState, 'active' | 'wrong'>
  summary: Pick<MasterySummary, 'done' | 'chapters' | 'toNextLevel' | 'level'>
  now: number
  chapterName: (id: number) => string
}

/** a started chapter this close to CHAPTER_COMPLETE gets a nudge */
export const CHAPTER_NUDGE_GAP = 15

function clockOf(epochMs: number): string {
  const d = new Date(epochMs)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('vi-VN')

export function pickNotice({ needRefresh, offlineReady, progress, summary, now, chapterName }: NoticeInput): Notice {
  if (needRefresh) {
    return { id: 'update', text: 'Có phiên bản mới của app.', action: { kind: 'update', label: 'Cập nhật' } }
  }
  if (offlineReady) return { id: 'offline', text: 'App đã sẵn sàng dùng offline: câu hỏi và tiến độ có sẵn khi mất mạng.' }

  const running = Object.values(progress.active).filter((s) => !s.finished)
  const mock = running.find((s) => s.mode === 'mock' && s.deadline !== undefined)
  if (mock?.deadline !== undefined) {
    const text =
      mock.deadline > now
        ? `${mock.label} đang chạy, hết giờ lúc ${clockOf(mock.deadline)}.`
        : `${mock.label} đã hết giờ, mở lại để nộp bài và xem điểm.`
    return { id: 'mock', text, action: { kind: 'link', label: 'Vào bài thi', href: resumeHref(mock) } }
  }

  const started = running
    .filter((s) => s.mode !== 'mock' && (Object.keys(s.answers).length > 0 || roundOf(s) > 1))
    .sort((a, b) => b.startedAt - a.startedAt)[0]
  if (started) {
    const answered = Object.keys(started.answers).length
    return {
      id: 'resume',
      text:
        roundOf(started) > 1
          ? `${started.label} đang ở vòng ${roundOf(started)}: làm lại câu chưa đúng, ${answered}/${started.questionIds.length} câu.`
          : `${started.label} đang làm dở: ${answered}/${started.questionIds.length} câu.`,
      action: { kind: 'link', label: 'Làm tiếp', href: resumeHref(started) },
    }
  }

  if (progress.wrong.length > 0) {
    return {
      id: 'wrong',
      text: `${progress.wrong.length} câu sai đang chờ ôn lại. Làm đúng một lần là câu đó rời danh sách.`,
      action: { kind: 'link', label: 'Ôn câu sai', href: href('/quiz', { mode: 'wrong' }) },
    }
  }

  const close = summary.chapters
    .filter((c) => c.done > 0 && !c.complete && CHAPTER_COMPLETE - c.score <= CHAPTER_NUDGE_GAP)
    .sort((a, b) => b.score - a.score)[0]
  if (close) {
    return {
      id: 'chapter',
      text: `${chapterName(close.chapter)} còn ${fmt(CHAPTER_COMPLETE - close.score)} điểm nữa là hoàn thành, đảo sẽ mọc thêm cây.`,
      action: { kind: 'link', label: 'Ôn chương này', href: href('/quiz', { mode: 'chapter', chapter: close.chapter }) },
    }
  }

  if (summary.done === 0) {
    return {
      id: 'welcome',
      text: 'Chưa làm câu nào. Mỗi câu làm đúng giúp đảo của bạn xanh thêm.',
      action: { kind: 'link', label: 'Chọn đề', href: href('/exams') },
    }
  }

  if (summary.toNextLevel !== null) {
    return {
      id: 'level',
      text: `Còn ${fmt(summary.toNextLevel)} điểm thành thạo nữa để đảo lên cấp ${summary.level.level + 1}.`,
      action: { kind: 'link', label: 'Ôn theo chương', href: href('/chapters') },
    }
  }

  return { id: 'top', text: 'Đảo đã là rừng đầy đủ. Thi thử định kỳ để giữ phong độ.', action: { kind: 'link', label: 'Thi thử', href: href('/setup', { mode: 'mock' }) } }
}
