import { Check, TriangleAlert, X } from 'lucide-react'
import { CHAPTER_BY_ID, isTeacherQuestion, optionLetters } from '../../data/catalog'
import type { Letter, Question } from '../../data/types'
import { cn } from '../../lib/cn'

export type Reveal = 'none' | 'graded'

interface QuestionCardProps {
  question: Question
  /** 1-based position in the run */
  number: number
  /** letters currently highlighted (pending pick, mock pick or the graded answer) */
  picked: readonly Letter[]
  reveal: Reveal
  /** mock exams have no "Kiểm tra" step: picks are only kept until submit */
  mock?: boolean
  onPick: (letter: Letter) => void
}

export function QuestionMeta({ question }: { question: Question }) {
  const chapter = CHAPTER_BY_ID.get(question.chapter)
  return (
    <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-muted">
      {chapter && <span className="font-medium text-ink">Chương {chapter.roman}</span>}
      {isTeacherQuestion(question) ? (
        <span>Đề của thầy: {question.exams.join(', ')}</span>
      ) : (
        <span>
          Đề {question.exams.slice(0, 4).join(', ')}
          {question.exams.length > 4 && ` và ${question.exams.length - 4} đề khác`}
        </span>
      )}
    </p>
  )
}

/** "Đáp án chưa chắc" box; the note often names the voted letter, so it shows only once revealed. */
export function UncertainNote({ question, revealNote }: { question: Question; revealNote: boolean }) {
  if (!question.uncertain) return null
  return (
    <div role="note" className="flex gap-3 rounded-md bg-warn-soft px-4 py-3 text-sm text-warn">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>
        Đáp án câu này chưa chắc chắn, nên đối chiếu ảnh gốc và giáo trình.
        {revealNote && question.note && <span className="mt-1 block">Ghi chú: {question.note}</span>}
      </div>
    </div>
  )
}

type OptionState = 'idle' | 'picked' | 'correct' | 'missed' | 'wrong' | 'dim'

const OPTION: Record<OptionState, string> = {
  idle: 'border-line bg-surface hover:border-line-strong hover:bg-surface-soft',
  picked: 'border-ink bg-surface-soft',
  correct: 'border-good bg-good-soft',
  missed: 'border-good border-dashed bg-surface',
  wrong: 'border-bad bg-bad-soft',
  dim: 'border-line bg-surface opacity-70',
}

const KEY: Record<OptionState, string> = {
  idle: 'border border-line-strong text-ink',
  picked: 'bg-ink text-canvas',
  correct: 'bg-good text-surface',
  missed: 'border border-good text-good',
  wrong: 'bg-bad text-surface',
  dim: 'border border-line text-ink-muted',
}

const STATE_TEXT: Partial<Record<OptionState, string>> = {
  correct: 'Bạn chọn đúng',
  missed: 'Đáp án đúng',
  wrong: 'Bạn chọn, chưa đúng',
}

export function QuestionCard({ question, number, picked, reveal, mock = false, onPick }: QuestionCardProps) {
  const letters = optionLetters(question)
  const multi = question.answer.length > 1

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <QuestionMeta question={question} />
        <UncertainNote question={question} revealNote={reveal === 'graded'} />
        <h2 id="question-text" tabIndex={-1} className="font-sans text-xl leading-relaxed font-medium text-ink outline-none md:text-[22px]">
          <span className="sr-only">Câu {number}. </span>
          {question.question}
        </h2>
        {multi && (
          <p className="text-sm font-medium text-accent-ink">
            Câu này có {question.answer.length} đáp án đúng. {mock ? `Chọn đủ ${question.answer.length} đáp án.` : 'Chọn đủ rồi bấm Kiểm tra.'}
          </p>
        )}
      </div>

      <div role={multi ? 'group' : 'radiogroup'} aria-labelledby="question-text" className="space-y-2.5">
        {letters.map((letter, i) => {
          const isPicked = picked.includes(letter)
          const isAnswer = question.answer.includes(letter)
          let state: OptionState = isPicked ? 'picked' : 'idle'
          if (reveal === 'graded') {
            if (isAnswer) state = isPicked ? 'correct' : 'missed'
            else state = isPicked ? 'wrong' : 'dim'
          }
          const note = STATE_TEXT[state]
          return (
            <button
              key={letter}
              type="button"
              role={multi ? 'checkbox' : 'radio'}
              aria-checked={isPicked}
              aria-disabled={reveal === 'graded' || undefined}
              onClick={() => onPick(letter)}
              className={cn(
                'flex w-full items-start gap-4 rounded-md border-[1.5px] px-4 py-3.5 text-left transition-colors',
                reveal === 'graded' && 'cursor-default',
                OPTION[state],
              )}
            >
              <span
                aria-hidden="true"
                className={cn('grid size-9 shrink-0 place-items-center rounded-sm font-display text-base font-semibold', KEY[state])}
              >
                {letter}
              </span>
              <span className="min-w-0 flex-1 pt-1 text-[17px] leading-relaxed">
                <span className="sr-only">{letter}. </span>
                {question.options[letter]}
                {note && (
                  <span className={cn('mt-1 flex items-center gap-1 text-sm font-semibold', state === 'wrong' ? 'text-bad' : 'text-good')}>
                    {state === 'wrong' ? <X className="size-4" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
                    {note}
                  </span>
                )}
              </span>
              <kbd aria-hidden="true" className="mt-1.5 hidden rounded-[6px] border border-line px-1.5 text-xs text-ink-faint lg:block">
                {i + 1}
              </kbd>
            </button>
          )
        })}
      </div>
    </div>
  )
}
