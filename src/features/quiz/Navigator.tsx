import { Check, Flag, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Letter, Question } from '../../data/types'
import { cn } from '../../lib/cn'
import { NAV_STATE_TEXT, navState, type NavState } from './runner'

const CELL: Record<NavState, string> = {
  blank: 'border border-line bg-surface text-ink hover:border-line-strong',
  answered: 'bg-ink text-canvas',
  correct: 'bg-good-soft text-good border border-good/40',
  wrong: 'bg-bad-soft text-bad border border-bad/40',
}

interface NavigatorProps {
  questions: readonly Question[]
  answers: Readonly<Record<string, Letter[]>>
  flagged: readonly string[]
  index: number
  isMock: boolean
  onGo: (index: number) => void
}

/** Numbered grid of the run's questions; state is shown by fill, a corner mark and the button's name. */
export function Navigator({ questions, answers, flagged, index, isMock, onGo }: NavigatorProps) {
  const gridRef = useRef<HTMLDivElement>(null)

  // keep the current number visible when the grid scrolls
  useEffect(() => {
    const grid = gridRef.current
    const current = grid?.querySelector<HTMLElement>('[aria-current="step"]')
    if (!grid || !current) return
    const top = current.offsetTop - grid.offsetTop
    if (top < grid.scrollTop || top + current.offsetHeight > grid.scrollTop + grid.clientHeight) {
      grid.scrollTop = top - grid.clientHeight / 2
    }
  }, [index])

  return (
    <div>
      <div ref={gridRef} role="group" aria-label="Danh sách câu" className="grid max-h-[46dvh] grid-cols-8 gap-1.5 overflow-y-auto p-0.5 lg:max-h-[40dvh]">
        {questions.map((q, i) => {
          const state = navState(q, answers, isMock)
          const isFlagged = flagged.includes(q.id)
          return (
            <button
              key={`${i}-${q.id}`}
              type="button"
              onClick={() => onGo(i)}
              aria-current={i === index ? 'step' : undefined}
              aria-label={`Câu ${i + 1}, ${NAV_STATE_TEXT[state]}${isFlagged ? ', đã đánh dấu' : ''}`}
              className={cn(
                'relative grid aspect-square place-items-center rounded-sm font-display text-[13px] font-semibold tabular-nums',
                CELL[state],
                i === index && 'ring-2 ring-accent-ink ring-offset-2 ring-offset-surface',
              )}
            >
              {i + 1}
              {state === 'correct' && <Check strokeWidth={3} className="absolute right-0.5 bottom-0.5 size-2.5" aria-hidden="true" />}
              {state === 'wrong' && <X strokeWidth={3} className="absolute right-0.5 bottom-0.5 size-2.5" aria-hidden="true" />}
              {isFlagged && <Flag className="absolute -top-1 -right-1 size-3.5 fill-warn text-warn" aria-hidden="true" />}
            </button>
          )
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-muted" aria-label="Chú thích">
        {isMock ? (
          <li className="flex items-center gap-1.5">
            <span className="size-3.5 rounded-[4px] bg-ink" aria-hidden="true" /> Đã chọn
          </li>
        ) : (
          <>
            <li className="flex items-center gap-1.5">
              <span className="grid size-3.5 place-items-center rounded-[4px] bg-good-soft text-good" aria-hidden="true">
                <Check strokeWidth={3} className="size-2.5" />
              </span>
              Đúng
            </li>
            <li className="flex items-center gap-1.5">
              <span className="grid size-3.5 place-items-center rounded-[4px] bg-bad-soft text-bad" aria-hidden="true">
                <X strokeWidth={3} className="size-2.5" />
              </span>
              Sai
            </li>
          </>
        )}
        <li className="flex items-center gap-1.5">
          <span className="size-3.5 rounded-[4px] border border-line" aria-hidden="true" /> Chưa làm
        </li>
        <li className="flex items-center gap-1.5">
          <Flag className="size-3.5 fill-warn text-warn" aria-hidden="true" /> Đánh dấu
        </li>
      </ul>
    </div>
  )
}
