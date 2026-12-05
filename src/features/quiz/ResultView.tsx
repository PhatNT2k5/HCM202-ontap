import { useEffect, useRef, useState } from 'react'
import { Cat, type CatMood } from '../../components/art'
import { Check, Home, Image as ImageIcon, Reload, Undo, X } from '../../components/icons'
import { ImageModal } from '../../components/ImageModal'
import { hasSourceImage } from '../../data/catalog'
import { missedQuestions } from './grading'
import type { Question } from '../../data/types'
import { href } from '../../lib/router'
import type { SavedSession } from '../progress/progressStore'
import { playSfx } from '../sound/sound'
import { Explanation } from './Explanation'

export interface QuizResult {
  session: SavedSession
  questions: Question[]
  correct: number
  answered: number
  durationSec: number
  reason: 'done' | 'timeout' | 'quit'
}

function verdict(pct: number): { mood: CatMood; title: string; text: string } {
  if (pct >= 80) return { mood: 'trophy', title: 'Rất tốt', text: 'Giữ nhịp này đến ngày thi. Ôn nốt vài câu sai bên dưới nếu còn.' }
  if (pct >= 50) return { mood: 'happy', title: 'Đã đạt', text: 'Ôn lại các câu sai bên dưới để kéo điểm lên trên 8.' }
  return { mood: 'sad', title: 'Cần ôn thêm', text: 'Xem lại các câu sai bên dưới, rồi làm lại bài này một lần nữa.' }
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return m ? `${m} phút ${s} giây` : `${s} giây`
}

export function ResultView({ result, onRetry }: { result: QuizResult; onRetry: () => void }) {
  const [imageFor, setImageFor] = useState<Question | null>(null)
  const { session, questions, correct, answered, durationSec, reason } = result
  const total = questions.length
  const pct = total ? Math.round((correct / total) * 100) : 0
  const score10 = total ? ((correct / total) * 10).toFixed(1) : '0'
  const v = verdict(pct)
  // each missed question once, even when the paper prints it twice
  const missed = missedQuestions(questions, session.answers)
  const isMock = session.mode === 'mock'

  const played = useRef(false)
  useEffect(() => {
    if (played.current) return
    played.current = true
    playSfx(pct >= 80 ? 'finish-great' : pct >= 50 ? 'finish-ok' : 'finish-bad')
  }, [pct])

  return (
    <div className="container page">
      <section className="result" aria-labelledby="result-title">
        <Cat mood={v.mood} className="result__cat" />
        <div className="result__body">
          <p className="result__context">
            {session.label}
            {reason === 'timeout' ? ', hết giờ' : isMock ? ', thi thử' : ''}
          </p>
          <h1 id="result-title" className="result__title">
            {v.title}
          </h1>
          <p className="result__score">
            <span className="num-pixel">{correct}</span>
            <span className="result__of">/{total} câu đúng</span>
          </p>
          <p className="muted">{v.text}</p>
          <dl className="result__stats">
            <div>
              <dt>Điểm hệ 10</dt>
              <dd>{score10}</dd>
            </div>
            <div>
              <dt>Tỉ lệ đúng</dt>
              <dd>{pct}%</dd>
            </div>
            <div>
              <dt>Đã làm</dt>
              <dd>
                {answered}/{total}
              </dd>
            </div>
            <div>
              <dt>Thời gian</dt>
              <dd>{formatDuration(durationSec)}</dd>
            </div>
          </dl>
          <div className="actions">
            {missed.length > 0 && (
              <a className="btn btn--primary" href={href('/quiz', { mode: 'wrong' })}>
                <Undo /> Ôn câu sai
              </a>
            )}
            <button type="button" className={missed.length > 0 ? 'btn' : 'btn btn--primary'} onClick={onRetry}>
              <Reload /> Làm lại
            </button>
            <a className="btn btn--quiet" href={href('/')}>
              <Home /> Trang chủ
            </a>
          </div>
        </div>
      </section>

      {missed.length > 0 && (
        <section className="section" aria-labelledby="review-title">
          <h2 id="review-title" className="section__title">
            Xem lại {missed.length} câu sai hoặc bỏ trống
          </h2>
          <ol className="review-list">
            {missed.map((q) => {
              const mine = session.answers[q.id]
              return (
                <li key={q.id} className="review-item">
                  <p className="review-item__q">
                    <span className="review-item__num">Câu {questions.indexOf(q) + 1}.</span> {q.question}
                    {q.uncertain && <span className="chip chip--warn">Đáp án chưa chắc</span>}
                  </p>
                  <p className="review-item__ans review-item__ans--good">
                    <Check aria-hidden="true" />
                    <span>
                      <span className="sr-only">Đáp án đúng: </span>
                      {q.answer.map((l) => `${l}. ${q.options[l] ?? ''}`).join('; ')}
                    </span>
                  </p>
                  <p className="review-item__ans review-item__ans--bad">
                    <X aria-hidden="true" />
                    <span>
                      <span className="sr-only">Bạn chọn: </span>
                      {mine ? mine.map((l) => `${l}. ${q.options[l] ?? ''}`).join('; ') : 'Bỏ trống'}
                    </span>
                  </p>
                  <Explanation question={q} picked={mine} />
                  {hasSourceImage(q) && (
                    <button type="button" className="btn btn--quiet btn--sm" onClick={() => setImageFor(q)}>
                      <ImageIcon /> Ảnh gốc
                    </button>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      )}
      {imageFor && <ImageModal question={imageFor} onClose={() => setImageFor(null)} />}
    </div>
  )
}
