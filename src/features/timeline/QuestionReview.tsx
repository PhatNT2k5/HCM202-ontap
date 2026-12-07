import { CheckCircle2, Repeat } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '../../design/components/Card'
import { cn } from '../../lib/cn'
import { RevealButton } from './RevealButton'
import { BY_PERIOD, FRAME_ITEMS, questionSectionId } from './reviewData'
import type { DatedQuestion } from './timelineQuestions'

interface RowState {
  hideAnswers: boolean
  revealed: ReadonlySet<string>
  reveal: (id: string) => void
}

function QuestionRow({ item, showDate, hideAnswers, revealed, reveal }: { item: DatedQuestion; showDate: boolean } & RowState) {
  const { question, date, answer, repeats, fromAnswer } = item
  const hidden = hideAnswers && !revealed.has(question.id)
  // a date read from the answer would give it away
  const dateHidden = hidden && fromAnswer
  return (
    <li className="relative grid grid-cols-[92px_minmax(0,1fr)] gap-x-5 pb-5 last:pb-0 sm:grid-cols-[124px_minmax(0,1fr)]">
      <div className="pt-0.5 text-right">
        {dateHidden ? (
          <span className="font-display text-base font-semibold text-ink-faint">?</span>
        ) : (
          <span
            className={cn(
              'font-display text-[15px] leading-snug font-semibold tabular-nums sm:text-base',
              !showDate && 'text-ink-faint',
            )}
          >
            {date.label}
          </span>
        )}
      </div>
      <div className="relative border-l-2 border-line pl-5">
        <span aria-hidden="true" className="absolute top-1.5 -left-[7px] size-3 rounded-full border-2 border-surface bg-accent-ink" />
        <p className="text-[15px] leading-relaxed">{question.question}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {hidden ? (
            <RevealButton label={`Xem đáp án: ${question.question}`} onReveal={() => reveal(question.id)} />
          ) : (
            <p className="inline-flex gap-1.5 rounded-md bg-good-soft px-2.5 py-1 text-[15px] font-medium text-ink">
              <CheckCircle2 className="mt-1 size-4 shrink-0 text-good" aria-hidden="true" />
              <span>{answer}</span>
            </p>
          )}
          {repeats > 1 && (
            <span
              title={`Câu này xuất hiện ${repeats} lần trong ngân hàng đề`}
              className="inline-flex items-center gap-1 rounded-full bg-bad-soft px-2 py-0.5 text-xs font-medium text-bad tabular-nums"
            >
              <Repeat className="size-3" aria-hidden="true" />
              Ra {repeats} lần
            </span>
          )}
        </div>
      </div>
    </li>
  )
}

function QuestionList({ items, ...state }: { items: readonly DatedQuestion[] } & RowState) {
  return (
    <ol>
      {items.map((item, i) => (
        <QuestionRow key={item.question.id} item={item} showDate={items[i - 1]?.date.label !== item.date.label} {...state} />
      ))}
    </ol>
  )
}

function SectionCard({ id, eyebrow, title, count, children }: { id: string; eyebrow: string; title: string; count: number; children: ReactNode }) {
  return (
    <section id={questionSectionId(id)} aria-labelledby={`${questionSectionId(id)}-title`} className="scroll-mt-6 md:scroll-mt-32">
      <Card className="p-5 sm:p-6">
        <header className="mb-5">
          <p className="font-display text-sm font-semibold tracking-wide text-accent-ink uppercase">{eyebrow}</p>
          <h2 id={`${questionSectionId(id)}-title`} className="mt-0.5 font-display text-xl leading-snug font-semibold sm:text-2xl">
            {title}
          </h2>
          <p className="mt-1 text-sm text-ink-muted tabular-nums">{count} câu</p>
        </header>
        {children}
      </Card>
    </section>
  )
}

/** Every bank question that asks about a date, in time order, filed under the five periods. */
export function QuestionReview(state: RowState) {
  return (
    <div className="space-y-5">
      {FRAME_ITEMS.length > 0 && (
        <SectionCard id="khung" eyebrow="Học trước" title="Khung 5 giai đoạn" count={FRAME_ITEMS.length}>
          <QuestionList items={FRAME_ITEMS} {...state} />
        </SectionCard>
      )}
      {BY_PERIOD.map(({ period, groups, total }) => (
        <SectionCard key={period.id} id={period.id} eyebrow={period.range} title={period.title} count={total}>
          {state.hideAnswers ? (
            // year headings would give away "năm nào?" answers
            <QuestionList items={groups.flatMap((g) => g.items)} {...state} />
          ) : (
          <div className="space-y-6">
            {groups.map((group) => (
              <div key={group.label}>
                <h3 className="mb-3 flex items-center gap-3 font-display text-lg font-semibold tabular-nums">
                  {group.label}
                  <span className="h-px flex-1 bg-line" aria-hidden="true" />
                  <span className="text-sm font-normal text-ink-muted">{group.items.length} câu</span>
                </h3>
                <QuestionList items={group.items} {...state} />
              </div>
            ))}
          </div>
          )}
        </SectionCard>
      ))}
    </div>
  )
}
