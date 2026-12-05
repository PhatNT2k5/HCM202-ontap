import { Check } from 'lucide-react'
import { cn } from '../../lib/cn'
import type { ProgressState } from '../progress/store'
import { PART_MAX } from './parts'
import { nextPart, partHref, partStates, runText, type ListRef } from './partProgress'

interface PartLinksProps extends ListRef {
  /** the whole list, in its own order */
  ids: readonly string[]
  /** what the list is called, for screen readers: "đề SP24", "chương III" */
  name: string
  progress: Pick<ProgressState, 'stats' | 'active'>
  className?: string
}

/** "Học theo phần": one link per short part of a long list, with its own progress. Nothing for short lists. */
export function PartLinks({ mode, examId, chapter, ids, name, progress, className }: PartLinksProps) {
  const list: ListRef = { mode, examId, chapter }
  const states = partStates(list, ids, progress)
  if (states.length < 2) return null
  const doneCount = states.filter((s) => s.done).length
  const next = nextPart(states)
  return (
    <div className={cn('border-t border-line pt-3', className)}>
      <p className="mb-2 flex flex-wrap justify-between gap-x-4 text-sm text-ink-muted">
        <span>
          Học theo phần: {states.length} phần, mỗi phần tối đa {PART_MAX} câu. Sai câu nào làm lại câu đó tới khi đúng hết.
        </span>
        <span className={cn('tabular-nums', doneCount === states.length && 'font-medium text-good')}>
          {doneCount}/{states.length} phần hoàn thành
        </span>
      </p>
      <ul className="flex flex-wrap gap-2">
        {states.map((s) => {
          const { part: p, coverage: c } = s
          const isNext = next?.part.index === p.index
          const state = s.saved ? `đang làm ${runText(s)}` : s.done ? 'hoàn thành' : `đã làm ${c.done}/${c.total}`
          return (
            <li key={p.index}>
              <a
                href={partHref(list, s)}
                aria-label={`Phần ${p.index} ${name}, câu ${p.from} đến ${p.to}, ${state}${isNext ? ', phần học tiếp theo' : ''}`}
                aria-current={isNext ? 'step' : undefined}
                className={cn(
                  'flex min-w-[104px] flex-col gap-1 rounded-sm border px-3 py-2 text-sm transition-colors hover:border-line-strong focus-visible:outline-2 focus-visible:outline-focus',
                  s.saved || isNext ? 'border-accent-ink/60 bg-accent-soft' : 'border-line bg-surface-soft',
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display font-semibold">Phần {p.index}</span>
                  {s.done && <Check className="size-4 text-good" aria-hidden="true" />}
                </span>
                <span className="text-xs text-ink-muted tabular-nums">
                  Câu {p.from}–{p.to} · {s.saved ? runText(s) : `${c.done}/${c.total}`}
                </span>
                <span aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-surface-sunk">
                  <span
                    className={cn('block h-full rounded-full', s.done ? 'bg-good' : 'bg-accent-gradient')}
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
