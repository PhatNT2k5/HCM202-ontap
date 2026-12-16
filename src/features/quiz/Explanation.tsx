import { Check, ChevronDown, Lightbulb, MessagesSquare, TriangleAlert, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Letter, Question } from '../../data/types'
import { loadExplanations, type QuestionExplanation } from './explanations'

function useExplanation(questionId: string): QuestionExplanation | undefined {
  const [state, setState] = useState<{ id: string; data: QuestionExplanation | undefined }>({ id: '', data: undefined })
  useEffect(() => {
    let alive = true
    void loadExplanations().then((all) => {
      if (alive) setState({ id: questionId, data: all[questionId] })
    })
    return () => {
      alive = false
    }
  }, [questionId])
  return state.id === questionId ? state.data : undefined
}

const optionLabel = (question: Question, letter: Letter) => `${letter}. ${question.options[letter] ?? ''}`

/** "Mẹo tránh bẫy": how exams twist this point, shown after right and wrong answers alike. */
function Tips({ tips }: { tips: readonly string[] }) {
  if (tips.length === 0) return null
  return (
    <section className="rounded-sm border-l-[3px] border-warn bg-warn-soft/60 py-2 pr-3 pl-3 text-[15px] leading-relaxed">
      <p className="mb-1 flex items-center gap-1.5 font-medium text-warn">
        <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
        Mẹo tránh bẫy
      </p>
      <div className="space-y-2">
        {tips.map((tip) => (
          <p key={tip} className="text-ink">
            {tip}
          </p>
        ))}
      </div>
    </section>
  )
}

/** Where the keyed answer comes from, so a comment vote is not mistaken for an official key. */
function AnswerBasis({ basis }: { basis: string | undefined }) {
  if (!basis) return null
  return (
    <p className="flex items-start gap-1.5 border-t border-line pt-3 text-sm leading-relaxed text-ink-muted">
      <MessagesSquare className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>
        <span className="font-medium text-ink">Nguồn đáp án:</span> {basis}
      </span>
    </p>
  )
}

const SUMMARY =
  'flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-display font-semibold [&::-webkit-details-marker]:hidden'

/**
 * Collapsible explanation shown once a question is answered. After a wrong pick it opens
 * by itself: why each picked option is wrong, then which option is right and why.
 */
export function Explanation({ question, picked }: { question: Question; picked?: readonly Letter[] }) {
  const data = useExplanation(question.id)
  if (!data) return null

  const wrongPicks = (picked ?? []).filter((l) => !question.answer.includes(l))
  const missed = picked && picked.length > 0 ? question.answer.filter((l) => !picked.includes(l)) : []
  const isWrong = wrongPicks.length > 0 || missed.length > 0

  if (!isWrong) {
    if (!data.why && data.tips.length === 0 && !data.basis) return null
    return (
      <details data-explain className="group rounded-md border border-line bg-surface">
        <summary className={SUMMARY}>
          <Lightbulb className="size-4.5 text-accent-ink" aria-hidden="true" />
          <span className="flex-1">Xem giải thích</span>
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-3 px-4 pb-4">
          {data.why && <p className="text-[15px] leading-relaxed text-ink-muted">{data.why}</p>}
          <Tips tips={data.tips} />
          <AnswerBasis basis={data.basis} />
        </div>
      </details>
    )
  }

  return (
    <details data-explain open className="group rounded-md border border-line bg-surface">
      <summary className={SUMMARY}>
        <Lightbulb className="size-4.5 text-accent-ink" aria-hidden="true" />
        <span className="flex-1">Vì sao sai?</span>
        <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-3 px-4 pb-4 text-[15px] leading-relaxed">
        {wrongPicks.map((letter) => (
          <section key={letter} className="rounded-sm border-l-[3px] border-bad bg-bad-soft/60 py-2 pr-3 pl-3">
            <p className="mb-1 flex items-start gap-1.5 font-medium text-bad">
              <X className="mt-1 size-4 shrink-0" aria-hidden="true" />
              <span>
                Bạn chọn <strong>{optionLabel(question, letter)}</strong>
              </span>
            </p>
            <p className="text-ink">{data.wrong[letter] ?? 'Phương án này không khớp với nội dung đáp án đúng bên dưới.'}</p>
          </section>
        ))}
        {missed.length > 0 && wrongPicks.length === 0 && (
          <p className="text-ink-muted">Bạn chọn thiếu: câu này có {question.answer.length} đáp án đúng.</p>
        )}
        <section className="rounded-sm border-l-[3px] border-good bg-good-soft/60 py-2 pr-3 pl-3">
          <p className="mb-1 flex items-start gap-1.5 font-medium text-good">
            <Check className="mt-1 size-4 shrink-0" aria-hidden="true" />
            <span>
              Đáp án đúng: <strong>{question.answer.map((l) => optionLabel(question, l)).join('; ')}</strong>
            </span>
          </p>
          {data.why && <p className="text-ink">{data.why}</p>}
        </section>
        <Tips tips={data.tips} />
        <AnswerBasis basis={data.basis} />
      </div>
    </details>
  )
}
