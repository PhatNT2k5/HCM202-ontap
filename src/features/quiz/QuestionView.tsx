import { CHAPTER_BY_ID, optionLetters } from '../../data/catalog'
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
      <div className="q-meta">
        {chapter && <span className="chip chip--soft">Chương {chapter.roman}</span>}
        {question.exams.slice(0, 5).map((code) => (
          <span key={code} className="chip">
            {code}
          </span>
        ))}
        {question.exams.length > 5 && <span className="chip">+{question.exams.length - 5} đề</span>}
        {question.uncertain && (
          <span className="chip chip--warn" title="Đáp án chưa chắc chắn — nên xem ảnh gốc">
            <WarningDiamond /> Chưa chắc
          </span>
        )}
      </div>

      {question.uncertain && (
        <div className="warn-box" role="note">
          <WarningDiamond />
          <div>
            <b>Đáp án câu này chưa chắc chắn.</b> Đáp án được chấm là phương án đánh giá đúng nhất tạm thời; hãy đối chiếu ảnh gốc và
            giáo trình.
            {/* the note often names the voted letter, so only show it once graded */}
            {reveal === 'graded' && question.note && (
              <div className="muted" style={{ marginTop: 4 }}>
                Ghi chú: {question.note}
              </div>
            )}
          </div>
        </div>
      )}

      <p className="q-text">{question.question}</p>
      {multi && <p className="q-hint">▸ Chọn {question.answer.length} đáp án rồi nhấn Enter để kiểm tra.</p>}

      <div className="options" role={multi ? 'group' : 'radiogroup'} aria-label="Các lựa chọn">
        {letters.map((letter) => {
          const isPicked = picked.includes(letter)
          const isAnswer = question.answer.includes(letter)
          let state = ''
          let label = ''
          if (reveal === 'graded') {
            if (isAnswer) {
              state = 'opt--correct'
              label = isPicked ? 'Bạn chọn · Đúng' : 'Đáp án đúng'
            } else if (isPicked) {
              state = 'opt--wrong'
              label = 'Bạn chọn · Sai'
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
