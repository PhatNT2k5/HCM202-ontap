import { CHAPTER_BY_ID, isTeacherQuestion, optionLetters } from '../../data/catalog'
import type { Letter, Question } from '../../data/types'
import { Check, WarningDiamond, X } from '../../components/icons'

export type Reveal = 'none' | 'graded'

interface QuestionViewProps {
  question: Question
  /** letters currently highlighted (pending pick, or the submitted answer) */
  picked: Letter[]
  reveal: Reveal
  onPick: (letter: Letter) => void
}

export function QuestionView({ question, picked, reveal, onPick }: QuestionViewProps) {
  const letters = optionLetters(question)
  const multi = question.answer.length > 1
  const chapter = CHAPTER_BY_ID.get(question.chapter)

  return (
    <div>
      <p className="q-meta">
        {chapter && <span>Chương {chapter.roman}</span>}
        {isTeacherQuestion(question) ? (
          <span>Đề của thầy: {question.exams.join(', ')}</span>
        ) : (
          <span>
            Đề {question.exams.slice(0, 4).join(', ')}
            {question.exams.length > 4 && ` và ${question.exams.length - 4} đề khác`}
          </span>
        )}
      </p>

      {question.uncertain && (
        <div className="warn-box" role="note">
          <WarningDiamond aria-hidden="true" />
          <div>
            Đáp án câu này chưa chắc chắn, nên đối chiếu ảnh gốc và giáo trình.
            {/* the note often names the voted letter, so only show it once graded */}
            {reveal === 'graded' && question.note && <span className="warn-box__note">Ghi chú: {question.note}</span>}
          </div>
        </div>
      )}

      <p className="q-text">{question.question}</p>
      {multi && <p className="q-hint">Câu này có {question.answer.length} đáp án đúng. Chọn đủ rồi bấm Kiểm tra.</p>}

      <div className="options" role={multi ? 'group' : 'radiogroup'} aria-label="Các lựa chọn">
        {letters.map((letter) => {
          const isPicked = picked.includes(letter)
          const isAnswer = question.answer.includes(letter)
          let state = ''
          let label = ''
          if (reveal === 'graded') {
            if (isAnswer) {
              state = 'opt--correct'
              label = isPicked ? 'Bạn chọn đúng' : 'Đáp án đúng'
            } else if (isPicked) {
              state = 'opt--wrong'
              label = 'Bạn chọn'
            } else {
              state = 'opt--dim'
            }
          } else if (isPicked) {
            state = 'opt--picked'
          }
          return (
            <button
              key={letter}
              type="button"
              className={`opt ${state}`}
              onClick={() => onPick(letter)}
              disabled={reveal === 'graded'}
              role={multi ? 'checkbox' : 'radio'}
              aria-checked={isPicked}
            >
              <span className="opt__key" aria-hidden="true">
                {letter}
              </span>
              <span>
                <span className="sr-only">{letter}. </span>
                {question.options[letter]}
                {label && <span className="opt__label">{label}</span>}
              </span>
              <span className="opt__mark" aria-hidden="true">
                {reveal === 'graded' && isAnswer && <Check />}
                {reveal === 'graded' && isPicked && !isAnswer && <X />}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
