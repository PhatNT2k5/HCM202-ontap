import { Check, Clock, GraduationCap, Shuffle } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { PageLayout, PageTitle } from '../../app/PageLayout'
import {
  CHAPTERS,
  CHAPTER_BY_ID,
  EXAMS,
  EXAM_BY_ID,
  MOCK_DEFAULTS,
  PT_DEFAULTS,
  PT_EXAM_ID,
  QUESTIONS,
  QUESTION_BY_ID,
  TEACHER_SETS,
  ptPoolIds,
} from '../../data/catalog'
import type { TeacherSet } from '../../data/types'
import { Button } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { cn } from '../../lib/cn'
import { clampInt } from '../../lib/numbers'
import { href, navigate } from '../../lib/router'

const COUNTS = [10, 20, 30, 50, 100]

const INPUT =
  'h-11 w-full rounded-md border border-line-strong bg-surface px-3 text-[15px] text-ink disabled:bg-surface-sunk disabled:text-ink-muted'

function Field({ label, htmlFor, children, hint }: { label: string; htmlFor?: string; children: ReactNode; hint?: string }) {
  const Tag = htmlFor ? 'label' : 'p'
  return (
    <div className="space-y-2">
      <Tag {...(htmlFor ? { htmlFor } : {})} className="block font-display text-[15px] font-semibold">
        {label}
      </Tag>
      {children}
      {hint && <p className="text-sm text-ink-muted">{hint}</p>}
    </div>
  )
}

interface ChipProps {
  pressed: boolean
  onClick: () => void
  children: ReactNode
  title?: string
  label?: string
}

function Chip({ pressed, onClick, children, title, label }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      onClick={onClick}
      title={title}
      className={cn(
        'inline-flex h-10 min-w-12 items-center justify-center gap-1.5 rounded-md px-3 font-display text-sm font-medium transition-colors',
        pressed ? 'bg-ink text-canvas' : 'border border-line-strong bg-surface text-ink hover:bg-surface-soft',
      )}
    >
      {pressed && <Check className="size-3.5" aria-hidden="true" />}
      {children}
    </button>
  )
}

function RandomSetup() {
  const countId = useId()
  const [count, setCount] = useState('20')
  const [chapters, setChapters] = useState<number[]>(CHAPTERS.map((c) => c.id))
  const [skipUncertain, setSkipUncertain] = useState(false)

  const pool = QUESTIONS.filter((q) => chapters.includes(q.chapter) && (!skipUncertain || !q.uncertain)).length
  const n = Math.min(clampInt(count, 1, Math.max(pool, 1), 20), pool)

  const toggle = (id: number) => setChapters((list) => (list.includes(id) ? list.filter((c) => c !== id) : [...list, id].sort()))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (pool === 0) return
    navigate('/quiz', {
      mode: 'random',
      n,
      ch: chapters.length === CHAPTERS.length ? undefined : chapters.join(','),
      skip: skipUncertain ? 1 : undefined,
    })
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Field label="Số câu">
        <div role="group" aria-label="Số câu" className="flex flex-wrap items-center gap-2">
          {COUNTS.map((c) => (
            <Chip key={c} pressed={Number(count) === c} onClick={() => setCount(String(c))}>
              {c}
            </Chip>
          ))}
          <input
            id={countId}
            className={cn(INPUT, 'w-24')}
            type="number"
            inputMode="numeric"
            min={1}
            max={pool}
            value={count}
            onChange={(e) => setCount(e.target.value)}
            aria-label="Số câu tùy chọn"
          />
        </div>
      </Field>
      <Field label="Chương">
        <div role="group" aria-label="Lọc theo chương" className="flex flex-wrap gap-2">
          {CHAPTERS.map((c) => (
            <Chip key={c.id} pressed={chapters.includes(c.id)} onClick={() => toggle(c.id)} title={c.title} label={`Chương ${c.roman}`}>
              {c.roman}
            </Chip>
          ))}
          <Button variant="ghost" size="sm" className="h-10" onClick={() => setChapters(CHAPTERS.map((c) => c.id))}>
            Chọn tất cả
          </Button>
        </div>
      </Field>
      <label className="flex items-center gap-3 text-[15px]">
        <input type="checkbox" className="size-5 accent-[var(--accent-ink)]" checked={skipUncertain} onChange={(e) => setSkipUncertain(e.target.checked)} />
        Bỏ qua các câu có đáp án chưa chắc
      </label>
      <p className="rounded-md bg-surface-soft px-4 py-3 text-[15px]" aria-live="polite">
        Có <b>{pool}</b> câu phù hợp, sẽ bốc <b>{n}</b> câu.
      </p>
      <Button type="submit" variant="accent" size="lg" icon={<Shuffle />} disabled={pool === 0}>
        Bắt đầu {n} câu
      </Button>
    </form>
  )
}

function MockSetup() {
  const sourceId = useId()
  const countId = useId()
  const minId = useId()
  const [source, setSource] = useState('')
  const [count, setCount] = useState(String(MOCK_DEFAULTS.questions))
  const [minutes, setMinutes] = useState(String(MOCK_DEFAULTS.minutes))
  const exam = source ? EXAM_BY_ID.get(source) : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    navigate('/quiz', {
      mode: 'mock',
      exam: exam?.id,
      n: exam ? undefined : clampInt(count, 5, QUESTIONS.length, MOCK_DEFAULTS.questions),
      min: clampInt(minutes, 1, 180, MOCK_DEFAULTS.minutes),
    })
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Field label="Nguồn câu hỏi" htmlFor={sourceId}>
        <select id={sourceId} className={cn(INPUT, 'max-w-md')} value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="">Ngẫu nhiên từ toàn bộ ngân hàng</option>
          {EXAMS.map((ex) => (
            <option key={ex.id} value={ex.id}>
              Đề {ex.code} ({ex.questionIds.length} câu, đảo thứ tự)
            </option>
          ))}
        </select>
      </Field>
      <div className="grid max-w-md grid-cols-2 gap-4">
        <Field label="Số câu" htmlFor={countId}>
          <input
            id={countId}
            className={INPUT}
            type="number"
            inputMode="numeric"
            min={5}
            max={QUESTIONS.length}
            value={exam ? exam.questionIds.length : count}
            disabled={Boolean(exam)}
            onChange={(e) => setCount(e.target.value)}
          />
        </Field>
        <Field label="Số phút" htmlFor={minId}>
          <input id={minId} className={INPUT} type="number" inputMode="numeric" min={1} max={180} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>
      </div>
      <p className="rounded-md bg-surface-soft px-4 py-3 text-[15px]">
        Đề thật có {MOCK_DEFAULTS.questions} câu trong {MOCK_DEFAULTS.minutes} phút. Không hiện đúng sai cho đến khi nộp; hết giờ bài tự nộp.
        Tải lại trang vẫn giữ bài và đồng hồ.
      </p>
      <Button type="submit" variant="accent" size="lg" icon={<Clock />}>
        Bắt đầu thi
      </Button>
    </form>
  )
}

function setChapter(set: TeacherSet): string {
  const first = QUESTION_BY_ID.get(set.questionIds[0] ?? '')
  return CHAPTER_BY_ID.get(first?.chapter ?? 0)?.roman ?? '?'
}

/** Midterm progress test: a short timed run drawn only from the teacher's questions. */
function PtSetup() {
  const countId = useId()
  const minId = useId()
  const [sets, setSets] = useState<string[]>(TEACHER_SETS.map((s) => s.id))
  const [count, setCount] = useState(String(PT_DEFAULTS.questions))
  const [minutes, setMinutes] = useState(String(PT_DEFAULTS.minutes))

  const pool = ptPoolIds(sets).length
  const n = Math.min(clampInt(count, 5, Math.max(pool, 5), PT_DEFAULTS.questions), pool)
  const min = clampInt(minutes, 1, 180, PT_DEFAULTS.minutes)
  const all = sets.length === TEACHER_SETS.length

  const toggle = (id: string) =>
    setSets((list) => (list.includes(id) ? list.filter((s) => s !== id) : TEACHER_SETS.map((s) => s.id).filter((s) => s === id || list.includes(s))))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (sets.length === 0 || pool === 0) return
    navigate('/quiz', { mode: 'mock', exam: PT_EXAM_ID, sets: all ? undefined : sets.join(','), n, min })
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <Field label="Lấy câu từ đề của thầy" hint="Bỏ chọn những bộ không nằm trong phạm vi thi giữa kỳ.">
        <div role="group" aria-label="Bộ đề của thầy" className="flex flex-wrap gap-2">
          {TEACHER_SETS.map((set) => (
            <Chip key={set.id} pressed={sets.includes(set.id)} onClick={() => toggle(set.id)} title={set.subtitle}>
              <span className="text-ink-faint">{setChapter(set)}</span> {set.title}
            </Chip>
          ))}
          <Button variant="ghost" size="sm" className="h-10" onClick={() => setSets(TEACHER_SETS.map((s) => s.id))}>
            Chọn tất cả
          </Button>
        </div>
      </Field>
      <div className="grid max-w-md grid-cols-2 gap-4">
        <Field label="Số câu" htmlFor={countId}>
          <input id={countId} className={INPUT} type="number" inputMode="numeric" min={5} max={pool} value={count} onChange={(e) => setCount(e.target.value)} />
        </Field>
        <Field label="Số phút" htmlFor={minId}>
          <input id={minId} className={INPUT} type="number" inputMode="numeric" min={1} max={180} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>
      </div>
      <p className="rounded-md bg-surface-soft px-4 py-3 text-[15px]" aria-live="polite">
        Có <b>{pool}</b> câu của thầy, sẽ bốc ngẫu nhiên <b>{n}</b> câu trong <b>{min}</b> phút. Bài PT thật có {PT_DEFAULTS.questions} câu trong{' '}
        {PT_DEFAULTS.minutes} phút; không hiện đúng sai cho đến khi nộp, hết giờ bài tự nộp.
      </p>
      <Button type="submit" variant="accent" size="lg" icon={<GraduationCap />} disabled={pool === 0}>
        Bắt đầu thi PT
      </Button>
    </form>
  )
}

type MockKind = 'fe' | 'pt'

function MockTabs({ kind }: { kind: MockKind }) {
  const tabs: { id: MockKind; label: string; note: string }[] = [
    { id: 'fe', label: 'Cuối kỳ (FE)', note: `${MOCK_DEFAULTS.questions} câu · ${MOCK_DEFAULTS.minutes}′` },
    { id: 'pt', label: 'Giữa kỳ (PT)', note: `${PT_DEFAULTS.questions} câu · ${PT_DEFAULTS.minutes}′` },
  ]
  return (
    <nav aria-label="Kiểu thi thử" className="mb-6 flex max-w-3xl gap-2">
      {tabs.map((t) => (
        <a
          key={t.id}
          href={href('/setup', { mode: 'mock', kind: t.id === 'pt' ? 'pt' : undefined })}
          aria-current={kind === t.id ? 'page' : undefined}
          className={cn(
            'flex flex-1 flex-col rounded-md px-4 py-3 font-display transition-colors focus-visible:outline-2 focus-visible:outline-focus sm:flex-none sm:min-w-48',
            kind === t.id ? 'bg-ink text-canvas' : 'border border-line-strong bg-surface text-ink hover:bg-surface-soft',
          )}
        >
          <span className="text-[15px] font-semibold">{t.label}</span>
          <span className={cn('text-sm tabular-nums', kind === t.id ? 'opacity-80' : 'text-ink-muted')}>{t.note}</span>
        </a>
      ))}
    </nav>
  )
}

export function SetupPage({ params }: { params: URLSearchParams }) {
  const mode = params.get('mode') === 'mock' ? 'mock' : 'random'
  const kind: MockKind = params.get('kind') === 'pt' ? 'pt' : 'fe'
  const title = mode === 'mock' ? 'Thi thử hẹn giờ' : 'Trộn câu ngẫu nhiên'
  return (
    <PageLayout crumbs={[{ label: 'HCM202', href: href('/') }, { label: title }]}>
      <PageTitle
        lead={
          mode === 'mock'
            ? kind === 'pt'
              ? 'Thi giữa kỳ (Progress Test) do thầy ra đề, nên câu hỏi chỉ lấy từ đề của thầy.'
              : 'Làm như phòng thi: không hiện đúng sai cho đến khi nộp bài.'
            : 'Bốc ngẫu nhiên từ ngân hàng câu hỏi, có đáp án ngay sau mỗi câu.'
        }
      >
        {title}
      </PageTitle>
      {mode === 'mock' && <MockTabs kind={kind} />}
      <Card className="max-w-3xl p-5 sm:p-8">{mode === 'mock' ? kind === 'pt' ? <PtSetup /> : <MockSetup /> : <RandomSetup />}</Card>
    </PageLayout>
  )
}
