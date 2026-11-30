import { useEffect, useRef, useState } from 'react'
import { Cat, Decor, type CatMood } from '../../components/art'
import { Home, Image as ImageIcon, Reload, Trophy, Undo } from '../../components/icons'
import { ImageModal } from '../../components/ImageModal'
import { PixelWindow } from '../../components/PixelWindow'
import { isCorrect } from '../../data/catalog'
import type { Question } from '../../data/types'
import { href } from '../../lib/router'
import type { SavedSession } from '../progress/progressStore'
import { playSfx } from '../sound/sound'

export interface QuizResult {
  session: SavedSession
  questions: Question[]
  correct: number
  answered: number
  durationSec: number
  reason: 'done' | 'timeout' | 'quit'
}

function verdict(pct: number): { mood: CatMood; title: string; text: string } {
  if (pct >= 80) return { mood: 'trophy', title: 'Xuất sắc!', text: 'Mèo trao cúp cho bạn. Giữ phong độ này đến ngày thi nhé!' }
  if (pct >= 50) return { mood: 'happy', title: 'Qua môn rồi!', text: 'Khá lắm! Ôn thêm các câu sai để lên điểm cao hơn.' }
  return { mood: 'sad', title: 'Cố thêm chút nữa', text: 'Đừng nản — ôn lại các câu sai rồi thử lại, mèo tin bạn.' }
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
  const missed = questions.filter((q) => !session.answers[q.id] || !isCorrect(q, session.answers[q.id]))
  const isMock = session.mode === 'mock'

  const played = useRef(false)
  useEffect(() => {
    if (played.current) return
    played.current = true
    playSfx(pct >= 80 ? 'finish-great' : pct >= 50 ? 'finish-ok' : 'finish-bad')
  }, [pct])

  return (
    <div className="container setup">
      <Decor
        items={[
          { name: 'sparkles', top: '10px', left: '-10px', size: 30, anim: 'twinkle', wide: true },
          { name: 'star', top: '40px', right: '-6px', size: 26, anim: 'twinkle', delay: 0.6, wide: true },
          { name: 'flower', top: '300px', right: '-30px', size: 34, wide: true },
        ]}
      />
      <PixelWindow title={`Kết quả · ${session.label}`} icon={<Trophy />}>
        <div className="result">
          <div className="result__cat">
            <Cat mood={v.mood} className={v.mood === 'sad' ? '' : 'bob'} />
          </div>
          <div>
            <span className="tag">{reason === 'timeout' ? 'Hết giờ' : isMock ? 'Bài thi thử' : 'Bài ôn tập'}</span>
            <h2 style={{ margin: '12px 0 6px' }}>{v.title}</h2>
            <div className="result__score">
              {correct}
              <small>/{total}</small>
            </div>
            <p className="muted">{v.text}</p>
            <div className="result__stats">
              <span className="chip chip--soft">Điểm hệ 10: {score10}</span>
              <span className="chip">Tỉ lệ đúng: {pct}%</span>
              <span className="chip">Đã làm: {answered}/{total}</span>
              <span className="chip">Thời gian: {formatDuration(durationSec)}</span>
            </div>
            <div className="quiz__actions">
              <button type="button" className="btn" onClick={onRetry}>
                <Reload /> Làm lại
              </button>
              {missed.length > 0 && (
                <a className="btn btn--soft" href={href('/quiz', { mode: 'wrong' })}>
                  <Undo /> Ôn câu sai
                </a>
              )}
              <a className="btn btn--ghost" href={href('/')}>
                <Home /> Trang chủ
              </a>
            </div>
          </div>
        </div>
      </PixelWindow>

      {missed.length > 0 && (
        <section className="section">
          <div className="section__head">
            <div>
              <span className="tag">Xem lại</span>
              <h2>{missed.length} câu sai / bỏ trống</h2>
            </div>
          </div>
          <div className="review-list">
            {missed.map((q) => {
              const mine = session.answers[q.id]
              return (
                <article key={q.id} className="card review-item">
                  <div className="q-meta" style={{ marginBottom: 0 }}>
                    <span className="chip">Câu {questions.indexOf(q) + 1}</span>
                    {q.uncertain && <span className="chip chip--warn">Chưa chắc</span>}
                  </div>
                  <p className="review-item__q">{q.question}</p>
                  <div className="review-item__ans">
                    <div>
                      ✓ Đáp án đúng:{' '}
                      <b>
                        {q.answer.map((l) => `${l}. ${q.options[l] ?? ''}`).join(' | ')}
                      </b>
                    </div>
                    <div className="muted">
                      ✗ Bạn chọn: {mine ? mine.map((l) => `${l}. ${q.options[l] ?? ''}`).join(' | ') : '(bỏ trống)'}
                    </div>
                  </div>
                  <button type="button" className="btn btn--sm btn--ghost" style={{ marginTop: 10 }} onClick={() => setImageFor(q)}>
                    <ImageIcon /> Ảnh gốc
                  </button>
                </article>
              )
            })}
          </div>
        </section>
      )}
      {imageFor && <ImageModal question={imageFor} onClose={() => setImageFor(null)} />}
    </div>
  )
}
