import { Check, Lightbulb, PlayCircle, X } from 'lucide-react'
import { ButtonLink } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { ProgressBar } from '../../design/components/ProgressBar'
import { cn } from '../../lib/cn'
import { coverage } from '../progress/coverage'
import { useProgress, type ProgressState } from '../progress/progressStore'
import { listPlan } from '../quiz/partProgress'
import { PartLinks } from '../quiz/PartLinks'
import { TIMELINE_ALL, TIMELINE_SETS, type TimelineSet } from './reviewData'

function SetCard({ set, progress, featured = false }: { set: TimelineSet; progress: ProgressState; featured?: boolean }) {
  const c = coverage(set.ids, progress.stats)
  const plan = listPlan({ mode: 'timeline', examId: set.id }, set.ids, progress, {
    start: 'Làm trắc nghiệm',
    again: 'Ôn lại cả bộ',
    unit: 'bộ',
  })
  return (
    <li>
      <Card className={cn('grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_240px] sm:items-start sm:p-5', featured && 'ring-2 ring-accent-ink/40')}>
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold tracking-wide text-accent-ink uppercase">{set.eyebrow}</p>
          <h2 className="mt-0.5 font-display text-lg leading-snug font-semibold sm:text-xl">{set.title}</h2>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">{set.ids.length} câu, xếp theo thứ tự thời gian</p>
          {set.hook && (
            <p className="mt-3 flex gap-2.5 rounded-md bg-accent-soft px-3 py-2 text-sm">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden="true" />
              <span>{set.hook}</span>
            </p>
          )}
        </div>
        <div>
          <p className="mb-1.5 flex flex-wrap items-center gap-x-3 text-sm text-ink-muted">
            <span className="tabular-nums">
              {c.done}/{c.total} câu
            </span>
            {c.correct > 0 && (
              <span className="inline-flex items-center gap-1 font-medium text-good">
                <Check className="size-3.5" aria-hidden="true" />
                {c.correct} đúng
              </span>
            )}
            {c.wrong > 0 && (
              <span className="inline-flex items-center gap-1 font-medium text-bad">
                <X className="size-3.5" aria-hidden="true" />
                {c.wrong} sai
              </span>
            )}
          </p>
          <ProgressBar value={c.done} max={c.total} label={`Tiến độ ${set.title}`} />
          <ButtonLink
            href={plan.main.href}
            variant={plan.main.resumes || featured ? 'solid' : 'soft'}
            size="sm"
            className="mt-3 w-full"
            icon={<PlayCircle />}
            aria-label={`${plan.main.label}, ${set.title}`}
          >
            {plan.main.label}
          </ButtonLink>
          {plan.whole && (
            <a
              href={plan.whole.href}
              className="mt-2 block text-center text-sm font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-focus"
            >
              {plan.whole.label}
            </a>
          )}
        </div>
        <PartLinks mode="timeline" examId={set.id} ids={set.ids} name={set.title} progress={progress} className="sm:col-span-2" />
      </Card>
    </li>
  )
}

/** Multiple-choice runs over the dated bank questions, in time order: the whole line, or one period at a time. */
export function TimelineQuiz() {
  const progress = useProgress()
  return (
    <div className="space-y-6">
      <ol>
        <SetCard set={TIMELINE_ALL} progress={progress} featured />
      </ol>
      <section aria-labelledby="timeline-sets-title">
        <h2 id="timeline-sets-title" className="mb-3 font-display text-lg font-semibold">
          Hoặc làm từng giai đoạn
        </h2>
        <ol className="space-y-3">
          {TIMELINE_SETS.map((set) => (
            <SetCard key={set.id} set={set} progress={progress} />
          ))}
        </ol>
      </section>
    </div>
  )
}
