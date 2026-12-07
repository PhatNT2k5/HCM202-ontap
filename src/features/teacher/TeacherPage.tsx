import { Check, GraduationCap, PlayCircle, Star, X } from 'lucide-react'
import { PageLayout, PageTitle } from '../../app/PageLayout'
import { listPlan } from '../quiz/partProgress'
import { PartLinks } from '../quiz/PartLinks'
import { CHAPTER_BY_ID, PT_DEFAULTS, QUESTION_BY_ID, TEACHER_ALL_ID, TEACHER_QUESTIONS, TEACHER_SETS, TEACHER_SET_BY_ID } from '../../data/catalog'
import type { TeacherSet } from '../../data/types'
import { ButtonLink } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { ProgressBar } from '../../design/components/ProgressBar'
import { href } from '../../lib/router'
import { coverage } from '../progress/coverage'
import { useProgress, type ProgressState } from '../progress/progressStore'

function badgeOf(set: TeacherSet): string | null {
  if (set.id === TEACHER_ALL_ID) return null
  const first = QUESTION_BY_ID.get(set.questionIds[0] ?? '')
  return CHAPTER_BY_ID.get(first?.chapter ?? 0)?.roman ?? '?'
}

function SetRow({ set, progress }: { set: TeacherSet; progress: ProgressState }) {
  const c = coverage(set.questionIds, progress.stats)
  const roman = badgeOf(set)
  // the shuffled "all questions" set is one long run, not cut into parts
  const plan = listPlan({ mode: 'teacher', examId: set.id }, set.id === TEACHER_ALL_ID ? [] : set.questionIds, progress, {
    start: 'Làm bộ này',
    again: 'Ôn lại cả bộ',
    unit: 'bộ',
  })
  return (
    <li>
      <Card className="grid gap-4 p-4 sm:grid-cols-[56px_minmax(0,1fr)_220px] sm:items-center sm:p-5">
        <span
          aria-hidden="true"
          className="grid size-14 place-items-center rounded-full border-[1.5px] border-line-strong font-display text-lg font-semibold max-sm:hidden"
        >
          {roman ?? <Star className="size-5" />}
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg leading-snug font-semibold">{set.title}</h2>
          <p className="mt-1 text-sm text-ink-muted">{set.subtitle}</p>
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
            variant={plan.main.resumes ? 'solid' : 'soft'}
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
        {set.id !== TEACHER_ALL_ID && (
          <PartLinks mode="teacher" examId={set.id} ids={set.questionIds} name={`bộ ${set.title}`} progress={progress} className="sm:col-span-3" />
        )}
      </Card>
    </li>
  )
}

/** "Đề của thầy": the question banks of the teacher's review mini-games. */
export function TeacherPage() {
  const progress = useProgress()
  const all = TEACHER_SET_BY_ID.get(TEACHER_ALL_ID)
  return (
    <PageLayout crumbs={[{ label: 'HCM202', href: href('/') }, { label: 'Đề của thầy' }]}>
      <PageTitle
        lead={`${TEACHER_QUESTIONS.length} câu trích từ ${TEACHER_SETS.length} trò chơi ôn tập thầy làm, kèm giải thích theo giáo trình nếu trò chơi có. Làm đúng ở đây cũng được tính vào điểm thành thạo và hòn đảo.`}
      >
        Đề của thầy
      </PageTitle>
      <Card className="mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <h2 className="font-display text-lg font-semibold">Thi thử giữa kỳ (PT)</h2>
          <p className="text-sm text-ink-muted">
            {PT_DEFAULTS.questions} câu bốc ngẫu nhiên từ đề của thầy, {PT_DEFAULTS.minutes} phút, nộp bài mới biết đáp án.
          </p>
        </div>
        <ButtonLink href={href('/setup', { mode: 'mock', kind: 'pt' })} variant="accent" size="sm" icon={<GraduationCap />}>
          Thi thử PT
        </ButtonLink>
      </Card>
      <ol className="max-w-4xl space-y-3">
        {TEACHER_SETS.map((set) => (
          <SetRow key={set.id} set={set} progress={progress} />
        ))}
        {all && <SetRow set={all} progress={progress} />}
      </ol>
    </PageLayout>
  )
}
