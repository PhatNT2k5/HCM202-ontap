import { useEffect, useState } from 'react'
import { Lightbulb } from '../../components/icons'
import { loadExplanations } from './explanations'

function useExplanation(questionId: string): string | undefined {
  const [state, setState] = useState<{ id: string; text: string | undefined }>({ id: '', text: undefined })
  useEffect(() => {
    let alive = true
    void loadExplanations().then((all) => {
      if (alive) setState({ id: questionId, text: all[questionId] })
    })
    return () => {
      alive = false
    }
  }, [questionId])
  return state.id === questionId ? state.text : undefined
}

/** Collapsed "Xem giải thích" block shown once a question has been answered. */
export function Explanation({ questionId }: { questionId: string }) {
  const text = useExplanation(questionId)
  if (!text) return null
  return (
    <details className="explain">
      <summary>
        <Lightbulb aria-hidden="true" /> Xem giải thích
      </summary>
      <p>{text}</p>
    </details>
  )
}
