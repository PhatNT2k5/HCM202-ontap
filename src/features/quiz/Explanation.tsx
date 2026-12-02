import { useEffect, useState } from 'react'
import { Check, Lightbulb, X } from '../../components/icons'
import type { Letter, Question } from '../../data/types'
import { loadExplanations, type QuestionExplanation } from './explanations'

function useExplanation(questionId: string): QuestionExplanation | undefined {
  const [state, setState] = useState<{ id: string; data: QuestionExplanation | undefined }>({
    id: '',
    data: undefined,
  })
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

function optionLabel(question: Question, letter: Letter): string {
  return `${letter}. ${question.options[letter] ?? ''}`
}

/**
 * Collapsible explanation shown once a question has been answered.
 * After a wrong pick it opens by itself and walks through why each picked
 * option is wrong, then which option is right and why.
 */
export function Explanation({ question, picked }: { question: Question; picked?: Letter[] }) {
  const data = useExplanation(question.id)
  if (!data) return null

  const wrongPicks = (picked ?? []).filter((l) => !question.answer.includes(l))
  const missed = picked && picked.length > 0 ? question.answer.filter((l) => !picked.includes(l)) : []
  const isWrong = wrongPicks.length > 0 || missed.length > 0

  if (!isWrong) {
    if (!data.why) return null
    return (
      <details className="explain">
        <summary>
          <Lightbulb aria-hidden="true" /> Xem giải thích
        </summary>
        <p className="explain__body">{data.why}</p>
      </details>
    )
  }

  return (
    <details className="explain" open>
      <summary>
        <Lightbulb aria-hidden="true" /> Vì sao sai?
      </summary>
      <div className="explain__body">
        {wrongPicks.map((letter) => (
          <section key={letter} className="explain__part explain__part--bad">
            <p className="explain__head">
              <X aria-hidden="true" />
              <span>
                Bạn chọn <strong>{optionLabel(question, letter)}</strong>
              </span>
            </p>
            <p>{data.wrong[letter] ?? 'Phương án này không khớp với nội dung đáp án đúng bên dưới.'}</p>
          </section>
        ))}
        {missed.length > 0 && wrongPicks.length === 0 && (
          <p className="explain__note">Bạn chọn thiếu: câu này có {question.answer.length} đáp án đúng.</p>
        )}
        <section className="explain__part explain__part--good">
          <p className="explain__head">
            <Check aria-hidden="true" />
            <span>
              Đáp án đúng:{' '}
              <strong>{question.answer.map((l) => optionLabel(question, l)).join('; ')}</strong>
            </span>
          </p>
          {data.why && <p>{data.why}</p>}
        </section>
      </div>
    </details>
  )
}
