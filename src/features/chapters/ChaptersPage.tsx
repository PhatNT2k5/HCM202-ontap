import { ArrowRight, Check, GraduationCap, PlayCircle, Shuffle } from 'lucide-react'
import { PageLayout, PageTitle } from '../../app/PageLayout'
import { listPlan } from '../quiz/partProgress'
import { PartLinks } from '../quiz/PartLinks'
import { CHAPTERS, TEACHER_SETS, questionsOfChapter } from '../../data/catalog'
import { ButtonLink } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { ProgressBar } from '../../design/components/ProgressBar'
import { SectionHeading } from '../../design/components/SectionHeading'
import { cn } from '../../lib/cn'
import { href } from '../../lib/router'
import { CHAPTER_COMPLETE, MASTERY_RULES } from '../progress/mastery'
import { useProgress } from '../progress/progressStore'
import { useMastery } from '../progress/useMastery'

const fmt = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })

function ChaptersAside() {
  return (
    <div className="space-y-4">
      <Card className="p-5 sm:p-6">
        <SectionHeading tone="good" icon={<Shuffle />} className="mb-2">
          Trộn nhiều chương
        </SectionHeading>
        <p className="mb-4 text-sm text-ink-muted">Bốc số câu tùy chọn, lọc theo các chương muốn ôn, có thể bỏ câu đáp án chưa chắc.</p>
        <ButtonLink href={href('/setup', { mode: 'random' })} variant="soft" className="w-full">
          Thiết lập bài trộn
        </ButtonLink>
      </Card>
      <Card className="p-5 sm:p-6">
        <SectionHeading tone="good" icon={<GraduationCap />} className="mb-2">
          Đề của thầy
        </SectionHeading>
        <p className="mb-4 text-sm text-ink-muted">Câu hỏi trích từ {TEACHER_SETS.length} trò chơi ôn tập thầy làm.</p>
        <ButtonLink href={href('/teacher')} variant="soft" className="w-full" trailing={<ArrowRight />}>
          Xem các bộ đề
        </ButtonLink>
      </Card>
      <p className="px-1 text-sm text-ink-muted">
        {MASTERY_RULES.chapter} Chương được gán bằng cách đối chiếu câu hỏi với slide bài giảng.
      </p>
    </div>
  )
}

export function ChaptersPage() {
  const summary = useMastery()
  const progress = useProgress()
  return (
    <PageLayout crumbs={[{ label: 'HCM202', href: href('/') }, { label: 'Theo chương' }]} aside={<ChaptersAside />} asideLabel="Cách ôn khác">
      <PageTitle
        lead={`Mỗi chương đạt ${CHAPTER_COMPLETE} điểm thành thạo được tính là hoàn thành và mọc thêm một cụm cây trên đảo. Đã hoàn thành ${summary.completeChapters.length}/${CHAPTERS.length} chương.`}
      >
        Ôn theo chương
      </PageTitle>
      <ol className="space-y-3">
        {CHAPTERS.map((ch) => {
          const m = summary.chapters.find((c) => c.chapter === ch.id)
          const score = m?.score ?? 0
          const ids = questionsOfChapter(ch.id).map((q) => q.id)
          const plan = listPlan({ mode: 'chapter', chapter: ch.id }, ids, progress, {
            start: 'Ôn chương này',
            again: 'Ôn lại cả chương',
            unit: 'chương',
          })
          return (
            <li key={ch.id}>
              <Card className="grid gap-4 p-4 sm:grid-cols-[56px_minmax(0,1fr)_200px] sm:items-center sm:p-5">
                <span
                  aria-hidden="true"
                  className={cn(
                    'grid size-14 place-items-center rounded-full font-display text-lg font-semibold max-sm:hidden',
                    m?.complete ? 'bg-accent-gradient text-accent-on' : 'border-[1.5px] border-line-strong text-ink',
                  )}
                >
                  {ch.roman}
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-lg leading-snug font-semibold">
                    <span className="text-ink-muted">Chương {ch.roman}. </span>
                    {ch.title}
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">{ch.topics.join(' · ')}</p>
                  {m?.complete && (
                    <p className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-good">
                      <Check className="size-4" aria-hidden="true" /> Hoàn thành
                    </p>
                  )}
                </div>
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between text-sm">
                    <span className="text-ink-muted tabular-nums">
                      {m?.done ?? 0}/{m?.total ?? 0} câu
                    </span>
                    <span className="font-display font-semibold tabular-nums">{fmt(score)} điểm</span>
                  </div>
                  <ProgressBar value={score} max={100} label={`Điểm thành thạo chương ${ch.roman}`} />
                  <ButtonLink
                    href={plan.main.href}
                    variant={plan.main.resumes ? 'solid' : 'soft'}
                    size="sm"
                    className="mt-3 w-full"
                    icon={<PlayCircle />}
                    aria-label={`${plan.main.label}, chương ${ch.roman}`}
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
                <PartLinks
                  mode="chapter"
                  chapter={ch.id}
                  ids={ids}
                  name={`chương ${ch.roman}`}
                  progress={progress}
                  className="sm:col-span-3"
                />
              </Card>
            </li>
          )
        })}
      </ol>
    </PageLayout>
  )
}
