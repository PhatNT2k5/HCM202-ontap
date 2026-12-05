import { Check, Clock, PlayCircle, RotateCcw, Timer, TriangleAlert, X } from 'lucide-react'
import { PageLayout, PageTitle } from '../../app/PageLayout'
import { resumeHref } from '../quiz/links'
import { PartLinks } from '../quiz/PartLinks'
import { EXAMS, MOCK_DEFAULTS, QUESTIONS } from '../../data/catalog'
import type { Exam } from '../../data/types'
import { ButtonLink } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { ProgressBar } from '../../design/components/ProgressBar'
import { SectionHeading } from '../../design/components/SectionHeading'
import { href } from '../../lib/router'
import { bestExamScore, coverage, formatScore10 } from '../progress/coverage'
import { useProgress, type ProgressState } from '../progress/progressStore'

function ExamCard({ exam, progress }: { exam: Exam; progress: ProgressState }) {
  const c = coverage(exam.questionIds, progress.stats)
  const best = bestExamScore(progress.sessions, exam.id)
  const saved = progress.active[`exam:${exam.id}`]
  const answered = saved && !saved.finished ? Object.keys(saved.answers).length : 0
  const count = exam.questionIds.length

  return (
    <Card className="flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold">{exam.code}</h2>
          <p className="text-sm text-ink-muted">{count} câu</p>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium tracking-wide text-ink-muted uppercase">Cao nhất</p>
          <p className="font-display text-2xl font-semibold tabular-nums">
            {best === null ? <span className="text-ink-faint">–</span> : formatScore10(best)}
            {best !== null && <span className="text-sm font-medium text-ink-muted">/10</span>}
          </p>
        </div>
      </div>

      <ProgressBar value={c.done} max={c.total} label={`Tiến độ đề ${exam.code}`} className="mt-4" />
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-muted">
        <span className="tabular-nums">
          {c.done}/{c.total} câu đã làm
          {c.total < count && ` (đề in lặp ${count - c.total} câu)`}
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

      <PartLinks mode="exam" examId={exam.id} ids={exam.questionIds} name={`đề ${exam.code}`} progress={progress} className="mt-4" />

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {answered > 0 ? (
          <ButtonLink href={resumeHref(saved)} variant="solid" size="sm" icon={<PlayCircle />} aria-label={`Làm tiếp đề ${exam.code}, đã làm ${answered}/${count} câu`}>
            Làm tiếp {answered}/{count}
          </ButtonLink>
        ) : (
          <ButtonLink href={href('/quiz', { mode: 'exam', exam: exam.id })} variant="soft" size="sm" icon={<PlayCircle />} aria-label={`Luyện đề ${exam.code}`}>
            Luyện đề
          </ButtonLink>
        )}
        <ButtonLink
          href={href('/quiz', { mode: 'mock', exam: exam.id, min: MOCK_DEFAULTS.minutes })}
          variant="outline"
          size="sm"
          icon={<Timer />}
          aria-label={`Thi thử đề ${exam.code} trong ${MOCK_DEFAULTS.minutes} phút`}
        >
          Thi thử {MOCK_DEFAULTS.minutes}′
        </ButtonLink>
      </div>
    </Card>
  )
}

function ExamsAside({ wrong }: { wrong: number }) {
  const uncertain = QUESTIONS.filter((q) => q.uncertain).length
  return (
    <div className="space-y-4">
      <Card className="p-5 sm:p-6">
        <SectionHeading tone="good" icon={<Clock />} className="mb-2">
          Thi thử như thật
        </SectionHeading>
        <p className="mb-4 text-sm text-ink-muted">
          {MOCK_DEFAULTS.questions} câu bốc ngẫu nhiên từ cả ngân hàng, {MOCK_DEFAULTS.minutes} phút, nộp bài mới biết đáp án.
        </p>
        <ButtonLink href={href('/setup', { mode: 'mock' })} variant="accent" className="w-full">
          Thiết lập bài thi thử
        </ButtonLink>
      </Card>
      <Card className="p-5 sm:p-6">
        <SectionHeading tone="bad" icon={<RotateCcw />} className="mb-2">
          Câu sai chờ ôn
        </SectionHeading>
        <p className={wrong > 0 ? 'mb-4 text-sm text-ink-muted' : 'text-sm text-ink-muted'}>
          {wrong > 0 ? `Làm đúng một lần là câu đó rời danh sách.` : 'Chưa có câu sai nào. Câu làm sai sẽ tự vào đây.'}
        </p>
        {wrong > 0 && (
          <ButtonLink href={href('/quiz', { mode: 'wrong' })} variant="soft" className="w-full">
            Ôn {wrong} câu sai
          </ButtonLink>
        )}
      </Card>
      <div className="flex gap-3 rounded-md bg-warn-soft p-4 text-sm text-warn">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          {uncertain} câu có đáp án chưa chắc được đánh dấu và luôn xem được ảnh gốc. Đáp án tổng hợp từ cộng đồng, nên đối chiếu ảnh gốc và
          giáo trình khi thấy nghi ngờ.
        </p>
      </div>
    </div>
  )
}

export function ExamsPage() {
  const progress = useProgress()
  return (
    <PageLayout
      crumbs={[{ label: 'HCM202', href: href('/') }, { label: 'Đề thi FE' }]}
      aside={<ExamsAside wrong={progress.wrong.length} />}
      asideLabel="Thi thử và câu sai"
    >
      <PageTitle lead={`${EXAMS.length} đề FE từ SP24 đến FA26. Luyện đề cho biết đúng sai ngay từng câu; thi thử chỉ chấm khi nộp bài.`}>
        Đề thi FE
      </PageTitle>
      <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {EXAMS.map((exam) => (
          <li key={exam.id} className="flex">
            <div className="flex w-full flex-col [&>*]:flex-1">
              <ExamCard exam={exam} progress={progress} />
            </div>
          </li>
        ))}
      </ul>
    </PageLayout>
  )
}
