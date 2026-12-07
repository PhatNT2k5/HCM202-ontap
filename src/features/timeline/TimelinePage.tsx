import { CalendarHeart, CalendarRange, Eye, EyeOff, Flame, Lightbulb, ListChecks, MapPin, PlayCircle, Timer } from 'lucide-react'
import { useState } from 'react'
import { PageLayout, PageTitle } from '../../app/PageLayout'
import { QUESTIONS, TEACHER_QUESTIONS } from '../../data/catalog'
import { Button, ButtonLink } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { SectionHeading } from '../../design/components/SectionHeading'
import { cn } from '../../lib/cn'
import { href } from '../../lib/router'
import { DATE_PAIRS, PERIODS, type TimelineEvent, type TimelinePeriod } from './events'
import { RevealButton } from './RevealButton'
import { QuestionReview } from './QuestionReview'
import { QUESTION_SECTIONS, QUESTION_TOTAL, questionSectionId } from './reviewData'
import { OFTEN_ASKED, countYearMentions } from './yearCounts'

const YEAR_COUNTS = countYearMentions([...QUESTIONS, ...TEACHER_QUESTIONS])
const EVENT_TOTAL = PERIODS.reduce((n, p) => n + p.events.length, 0)
const TOP_YEARS = [...YEAR_COUNTS.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)

type Tab = 'events' | 'questions'

const TABS: { id: Tab; label: string }[] = [
  { id: 'events', label: 'Dòng sự kiện' },
  { id: 'questions', label: `Ôn câu hỏi (${QUESTION_TOTAL})` },
]

type View = 'all' | 'hide-year' | 'hide-event'

const VIEWS: { id: View; label: string }[] = [
  { id: 'all', label: 'Xem đầy đủ' },
  { id: 'hide-year', label: 'Che năm' },
  { id: 'hide-event', label: 'Che sự kiện' },
]

const pillClass = (active: boolean) =>
  cn(
    'inline-flex h-10 items-center gap-1.5 rounded-md px-3.5 font-display text-sm font-medium transition-colors [&_svg]:size-4',
    active ? 'bg-ink text-canvas' : 'border border-line-strong bg-surface text-ink hover:bg-surface-soft',
  )

const eventKey = (period: TimelinePeriod, index: number) => `${period.id}:${index}`

function AskedBadge({ year }: { year: number }) {
  const count = YEAR_COUNTS.get(year) ?? 0
  if (count === 0) return null
  const often = count >= OFTEN_ASKED
  return (
    <span
      title={`${count} câu trong ngân hàng đề nhắc tới năm ${year}`}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums',
        often ? 'bg-bad-soft text-bad' : 'bg-surface-soft text-ink-muted',
      )}
    >
      {often && <Flame className="size-3" aria-hidden="true" />}
      {often ? `Hay thi · ${count} câu` : `${count} câu`}
    </span>
  )
}

function EventRow({ event, hideYear, hideEvent, onReveal }: { event: TimelineEvent; hideYear: boolean; hideEvent: boolean; onReveal: () => void }) {
  return (
    <li className="relative grid grid-cols-[92px_minmax(0,1fr)] gap-x-5 pb-5 last:pb-0 sm:grid-cols-[124px_minmax(0,1fr)]">
      <div className="pt-0.5 text-right">
        {hideYear ? (
          <RevealButton label={`Xem thời gian của mốc: ${event.text}`} onReveal={onReveal} />
        ) : (
          <span className="font-display text-[15px] leading-snug font-semibold tabular-nums sm:text-base">{event.when}</span>
        )}
      </div>
      <div className="relative border-l-2 border-line pl-5">
        <span aria-hidden="true" className="absolute top-1.5 -left-[7px] size-3 rounded-full border-2 border-surface bg-accent-ink" />
        {hideEvent ? (
          <RevealButton label={`Xem sự kiện năm ${event.when}`} onReveal={onReveal} />
        ) : (
          <>
            <p className="text-[15px] leading-relaxed">{event.text}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-2">
              {event.place && (
                <span className="inline-flex items-center gap-1 text-sm text-ink-muted">
                  <MapPin className="size-3.5" aria-hidden="true" />
                  {event.place}
                </span>
              )}
              {!hideYear && <AskedBadge year={event.year} />}
            </p>
          </>
        )}
      </div>
    </li>
  )
}

function PeriodSection({ period, view, revealed, reveal }: { period: TimelinePeriod; view: View; revealed: Set<string>; reveal: (key: string) => void }) {
  return (
    <section id={`moc-${period.id}`} aria-labelledby={`moc-${period.id}-title`} className="scroll-mt-6">
      <Card className="p-5 sm:p-6">
        <header className="mb-5">
          <p className="font-display text-sm font-semibold tracking-wide text-accent-ink uppercase">{period.range}</p>
          <h2 id={`moc-${period.id}-title`} className="mt-0.5 font-display text-xl leading-snug font-semibold sm:text-2xl">
            {period.title}
          </h2>
          <p className="mt-3 flex gap-2.5 rounded-md bg-accent-soft px-4 py-3 text-[15px]">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden="true" />
            <span>
              <b className="font-semibold">Mẹo nhớ:</b> {period.hook}
            </span>
          </p>
        </header>
        <ol>
          {period.events.map((event, i) => {
            const key = eventKey(period, i)
            const shown = revealed.has(key)
            return (
              <EventRow
                key={key}
                event={event}
                hideYear={view === 'hide-year' && !shown}
                hideEvent={view === 'hide-event' && !shown}
                onReveal={() => reveal(key)}
              />
            )
          })}
        </ol>
      </Card>
    </section>
  )
}

function TimelineAside() {
  const max = TOP_YEARS[0]?.[1] ?? 1
  return (
    <div className="space-y-4 xl:sticky xl:top-6">
      <Card className="p-5 sm:p-6">
        <SectionHeading tone="good" icon={<CalendarHeart />} className="mb-3">
          Ngày trùng nhau, nhớ theo cặp
        </SectionHeading>
        <ul className="space-y-3">
          {DATE_PAIRS.map((pair) => (
            <li key={pair.date} className="grid grid-cols-[64px_minmax(0,1fr)] gap-3">
              <span className="font-display text-lg font-semibold tabular-nums">{pair.date}</span>
              <span className="text-sm text-ink-muted">
                {pair.items.map((item) => (
                  <span key={item} className="block">
                    {item}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="p-5 sm:p-6">
        <SectionHeading tone="bad" icon={<Flame />} className="mb-3">
          Năm hay ra đề nhất
        </SectionHeading>
        <ul className="space-y-2">
          {TOP_YEARS.map(([year, count]) => (
            <li key={year} className="grid grid-cols-[48px_minmax(0,1fr)_56px] items-center gap-3 text-sm">
              <span className="font-display font-semibold tabular-nums">{year}</span>
              <span className="h-2 rounded-full bg-surface-soft">
                <span className="block h-full rounded-full bg-bad" style={{ width: `${(count / max) * 100}%` }} />
              </span>
              <span className="text-right text-ink-muted tabular-nums">{count} câu</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-ink-muted">Đếm số câu trong ngân hàng đề (FE và đề của thầy) có nhắc tới năm đó.</p>
      </Card>
      <Card className="space-y-2.5 p-5 sm:p-6">
        <SectionHeading tone="plain" icon={<PlayCircle />} className="mb-1">
          Luyện ngay
        </SectionHeading>
        <ButtonLink href={href('/quiz', { mode: 'teacher', exam: 'thay-2' })} variant="soft" className="w-full" icon={<PlayCircle />}>
          Bộ "Người đi tìm hình của nước"
        </ButtonLink>
        <ButtonLink href={href('/setup', { mode: 'mock', kind: 'pt' })} variant="outline" className="w-full" icon={<Timer />}>
          Thi thử PT
        </ButtonLink>
      </Card>
    </div>
  )
}

/** "Mốc thời gian": the dates the exams ask about, by period, with a hide-and-reveal self test, and every dated bank question in time order. */
export function TimelinePage() {
  const [tab, setTab] = useState<Tab>('events')
  const [view, setView] = useState<View>('all')
  const [hideAnswers, setHideAnswers] = useState(false)
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set())
  const onQuestions = tab === 'questions'
  const testing = onQuestions ? hideAnswers : view !== 'all'
  const revealTotal = onQuestions ? QUESTION_TOTAL : EVENT_TOTAL

  const switchTab = (next: Tab) => {
    setTab(next)
    setRevealed(new Set())
  }
  const choose = (next: View) => {
    setView(next)
    setRevealed(new Set())
  }
  const chooseHide = (next: boolean) => {
    setHideAnswers(next)
    setRevealed(new Set())
  }
  const reveal = (key: string) => setRevealed((prev) => new Set(prev).add(key))
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const sections = onQuestions
    ? QUESTION_SECTIONS.map((sec) => ({ target: questionSectionId(sec.id), label: sec.label }))
    : PERIODS.map((p) => ({ target: `moc-${p.id}`, label: p.range }))

  return (
    <PageLayout crumbs={[{ label: 'HCM202', href: href('/') }, { label: 'Mốc thời gian' }]} aside={<TimelineAside />} asideLabel="Mẹo nhớ và luyện tập">
      <PageTitle lead="Các mốc đề hay hỏi, xếp theo 5 giai đoạn hình thành tư tưởng Hồ Chí Minh. Học khung giai đoạn trước, rồi che năm hoặc che sự kiện để tự kiểm tra. Tab Ôn câu hỏi gom mọi câu có mốc thời gian trong ngân hàng đề, xếp theo đúng trình tự.">
        Mốc thời gian
      </PageTitle>

      <div role="group" aria-label="Nội dung" className="mb-4 inline-flex rounded-lg bg-surface-soft p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => switchTab(t.id)}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-md px-4 font-display text-[15px] font-semibold tabular-nums transition-colors [&_svg]:size-4',
              tab === t.id ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
            )}
          >
            {t.id === 'events' ? <CalendarRange aria-hidden="true" /> : <ListChecks aria-hidden="true" />}
            {t.label}
          </button>
        ))}
      </div>

      {/* sticky only where there is room for it; on phones it would cover a quarter of the screen */}
      <div className="mb-5 space-y-3 md:sticky md:top-0 md:z-10 md:-mx-8 md:bg-canvas/95 md:px-8 md:py-3 md:backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Cách xem" className="flex flex-wrap gap-2">
            {onQuestions ? (
              <>
                <button type="button" aria-pressed={!hideAnswers} onClick={() => chooseHide(false)} className={pillClass(!hideAnswers)}>
                  <Eye aria-hidden="true" /> Hiện đáp án
                </button>
                <button type="button" aria-pressed={hideAnswers} onClick={() => chooseHide(true)} className={pillClass(hideAnswers)}>
                  <EyeOff aria-hidden="true" /> Che đáp án
                </button>
              </>
            ) : (
              VIEWS.map((v) => (
                <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => choose(v.id)} className={pillClass(view === v.id)}>
                  {v.id === 'all' ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
                  {v.label}
                </button>
              ))
            )}
          </div>
          {testing && (
            <>
              <span className="ml-1 text-sm text-ink-muted tabular-nums" aria-live="polite">
                Đã lật {revealed.size}/{revealTotal}
              </span>
              <Button variant="ghost" size="sm" onClick={() => setRevealed(new Set())} disabled={revealed.size === 0}>
                Che lại hết
              </Button>
            </>
          )}
        </div>
        <nav aria-label="Giai đoạn" className="flex gap-2 overflow-x-auto pb-0.5">
          {sections.map((sec) => (
            <button
              key={sec.target}
              type="button"
              onClick={() => jump(sec.target)}
              className="h-8 shrink-0 rounded-full bg-surface-soft px-3 text-sm font-medium tabular-nums text-ink-muted transition-colors hover:text-ink"
            >
              {sec.label}
            </button>
          ))}
        </nav>
      </div>

      {testing && (
        <p className="mb-5 rounded-md bg-surface-soft px-4 py-3 text-[15px]">
          {onQuestions
            ? 'Đọc câu hỏi theo thứ tự thời gian, tự trả lời rồi bấm để kiểm tra.'
            : view === 'hide-year'
              ? 'Đọc sự kiện, tự nhớ ra thời gian rồi bấm để kiểm tra.'
              : 'Nhìn thời gian, tự kể ra sự kiện rồi bấm để kiểm tra.'}
        </p>
      )}

      {onQuestions ? (
        <QuestionReview hideAnswers={hideAnswers} revealed={revealed} reveal={reveal} />
      ) : (
        <div className="space-y-5">
          {PERIODS.map((period) => (
            <PeriodSection key={period.id} period={period} view={view} revealed={revealed} reveal={reveal} />
          ))}
        </div>
      )}
    </PageLayout>
  )
}
