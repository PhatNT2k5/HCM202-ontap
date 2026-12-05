import { Check } from 'lucide-react'
import { cn } from '../../lib/cn'
import { href } from '../../lib/router'
import { coverage } from '../progress/coverage'
import type { ProgressState } from '../progress/store'
import { resumeHref } from './links'
import { PART_MAX, splitParts } from './parts'
import { sessionKey } from './session'

interface PartLinksProps {
  mode: 'exam' | 'chapter' | 'teacher'
  examId?: string
  chapter?: number
  /** the whole list, in its own order */
  ids: readonly string[]
  /** what the list is called, for screen readers: "đề SP24", "chương III" */
  name: string
  progress: Pick<ProgressState, 'stats' | 'active'>
  className?: string
}

/** "Học theo phần": one link per short part of a long list, with its own progress. Nothing for short lists. */
export function PartLinks({ mode, examId, chapter, ids, name, progress, className }: PartLinksProps) {
  const parts = splitParts(ids)
  if (parts.length < 2) return null
  return (
    <div className={cn('border-t border-line pt-3', className)}>
      <p className="mb-2 text-sm text-ink-muted">
        Học theo phần: {parts.length} phần, mỗi phần tối đa {PART_MAX} câu
      </p>
      <ul className="flex flex-wrap gap-2">
        {parts.map((p) => {
          const c = coverage(p.ids, progress.stats)
          const saved = progress.active[sessionKey({ mode, examId, chapter, part: p.index })]
          const answered = saved && !saved.finished ? Object.keys(saved.answers).length : 0
          const mastered = c.total > 0 && c.done === c.total && c.wrong === 0
          const target = answered > 0 ? resumeHref(saved) : href('/quiz', { mode, exam: examId, chapter, part: p.index })
          const state = answered > 0 ? `đang làm ${answered}/${saved.questionIds.length}` : `đã làm ${c.done}/${c.total}`
          return (
            <li key={p.index}>
              <a
                href={target}
                aria-label={`Phần ${p.index} ${name}, câu ${p.from} đến ${p.to}, ${state}${mastered ? ', đã đúng hết' : ''}`}
                className={cn(
                  'flex min-w-[104px] flex-col gap-1 rounded-sm border px-3 py-2 text-sm transition-colors hover:border-line-strong focus-visible:outline-2 focus-visible:outline-focus',
                  answered > 0 ? 'border-accent-ink/60 bg-accent-soft' : 'border-line bg-surface-soft',
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display font-semibold">Phần {p.index}</span>
                  {mastered && <Check className="size-4 text-good" aria-hidden="true" />}
                </span>
                <span className="text-xs text-ink-muted tabular-nums">
                  Câu {p.from}–{p.to} · {answered > 0 ? `làm tiếp ${answered}/${saved.questionIds.length}` : `${c.done}/${c.total}`}
                </span>
                <span aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-surface-sunk">
                  <span
                    className={cn('block h-full rounded-full', mastered ? 'bg-good' : 'bg-accent-gradient')}
                    style={{ width: `${c.total ? (c.done / c.total) * 100 : 0}%` }}
                  />
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
