import { useState } from 'react'
import { Cat, Decor } from '../../components/art'
import { ArrowRight, Chart, Trash } from '../../components/icons'
import { PixelWindow } from '../../components/PixelWindow'
import { OfflineCard } from '../pwa/OfflineCard'
import { ProgressBar } from '../../components/ProgressBar'
import { CHAPTERS, EXAMS, QUESTIONS, questionsOfChapter } from '../../data/catalog'
import { href } from '../../lib/router'
import { resetProgress, useProgress, type ProgressState, type SessionRecord } from '../progress/progressStore'

interface Coverage {
  total: number
  done: number
  correct: number
  attempts: number
}

function measure(ids: string[], progress: ProgressState): Coverage {
  const out: Coverage = { total: ids.length, done: 0, correct: 0, attempts: 0 }
  for (const id of ids) {
    const s = progress.stats[id]
    if (!s) continue
    out.done += 1
    out.attempts += s.attempts
    if (s.lastCorrect) out.correct += 1
  }
  return out
}

function pct(a: number, b: number): string {
  return b ? `${Math.round((a / b) * 100)}%` : '—'
}

function bestMock(sessions: SessionRecord[], examId?: string): SessionRecord | undefined {
  return sessions
    .filter((s) => s.mode === 'mock' && (examId === undefined || s.examId === examId))
    .sort((a, b) => b.correct / b.total - a.correct / a.total)[0]
}

const MODE_LABEL: Record<SessionRecord['mode'], string> = {
  exam: 'Theo đề',
  chapter: 'Theo chương',
  random: 'Trộn',
  mock: 'Thi thử',
  wrong: 'Câu sai',
}

export function StatsPage() {
  const progress = useProgress()
  const [confirmReset, setConfirmReset] = useState(false)
  const all = measure(
    QUESTIONS.map((q) => q.id),
    progress,
  )
  const best = bestMock(progress.sessions)

  if (all.done === 0 && progress.sessions.length === 0) {
    return (
      <div className="container setup">
        <PixelWindow title="Thống kê" icon={<Chart />} bodyClassName="empty">
          <Cat mood="sleep" />
          <h3>Chưa có dữ liệu</h3>
          <p className="muted">Mèo đang ngủ chờ bạn làm câu đầu tiên. Kết quả sẽ hiện ở đây theo từng đề và từng chương.</p>
          <a className="btn" href={href('/')}>
            Bắt đầu ôn <ArrowRight />
          </a>
        </PixelWindow>
        <div style={{ height: 28 }} />
        <OfflineCard />
      </div>
    )
  }

  return (
    <div className="container setup">
      <Decor
        items={[
          { name: 'sparkles', top: '0', right: '-20px', size: 26, anim: 'twinkle', wide: true },
          { name: 'flower', top: '360px', left: '-42px', size: 34, wide: true },
          { name: 'crystal', top: '900px', right: '-40px', size: 34, wide: true },
        ]}
      />
      <div className="section__head" style={{ marginBottom: 20 }}>
        <div>
          <span className="tag">Thống kê</span>
          <h2 style={{ marginTop: 10 }}>Tiến độ của bạn</h2>
        </div>
        <span className="divider" />
        <button type="button" className="btn btn--sm btn--ghost" onClick={() => setConfirmReset(true)}>
          <Trash /> Xóa dữ liệu
        </button>
      </div>

      <div className="stats-cards">
        <div className="card stat">
          <div className="stat__label">Đã làm</div>
          <div className="stat__value">
            {all.done}
            <span className="muted" style={{ fontSize: 18 }}>
              /{all.total}
            </span>
          </div>
          <ProgressBar value={all.done} max={all.total} thin label="Độ phủ ngân hàng câu hỏi" />
        </div>
        <div className="card stat card--tint">
          <div className="stat__label">Tỉ lệ đúng</div>
          <div className="stat__value">{pct(all.correct, all.done)}</div>
          <div className="muted" style={{ fontSize: 12 }}>theo lần trả lời gần nhất</div>
        </div>
        <div className="card stat">
          <div className="stat__label">Câu sai chờ ôn</div>
          <div className="stat__value">{progress.wrong.length}</div>
          {progress.wrong.length > 0 && (
            <a href={href('/quiz', { mode: 'wrong' })} style={{ fontSize: 12 }}>
              Ôn ngay →
            </a>
          )}
        </div>
        <div className="card stat">
          <div className="stat__label">Thi thử tốt nhất</div>
          <div className="stat__value">{best ? `${((best.correct / best.total) * 10).toFixed(1)}` : '—'}</div>
          <div className="muted" style={{ fontSize: 12 }}>
            {best ? `${best.correct}/${best.total} · ${best.label}` : 'chưa thi thử'}
          </div>
        </div>
      </div>

      <OfflineCard />

      <div style={{ height: 28 }} />

      <PixelWindow title="Theo từng đề" icon={<Chart />}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Đề</th>
                <th className="num">Số câu</th>
                <th className="num">Đã làm</th>
                <th className="num" title="Số câu đúng (lần trả lời gần nhất) trên số câu đã làm">Đúng / đã làm</th>
                <th>Tiến độ</th>
                <th className="num">Thi thử</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {EXAMS.map((exam) => {
                const c = measure(exam.questionIds, progress)
                const mock = bestMock(progress.sessions, exam.id)
                return (
                  <tr key={exam.id}>
                    <td className="brand-font" style={{ fontSize: 22, whiteSpace: 'nowrap' }}>
                      {exam.code}
                    </td>
                    <td className="num">{c.total}</td>
                    <td className="num">{c.done}</td>
                    <td className="num">
                      {c.done ? `${c.correct}/${c.done}` : '—'}
                    </td>
                    <td className="bar">
                      <ProgressBar value={c.done} max={c.total} thin label={`Tiến độ ${exam.code}`} />
                    </td>
                    <td className="num">{mock ? `${mock.correct}/${mock.total}` : '—'}</td>
                    <td>
                      <a className="btn btn--sm btn--ghost" href={href('/quiz', { mode: 'exam', exam: exam.id })}>
                        Ôn
                      </a>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </PixelWindow>

      <div style={{ height: 28 }} />

      <PixelWindow title="Theo chương" icon={<Chart />}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Chương</th>
                <th className="num">Số câu</th>
                <th className="num">Đã làm</th>
                <th className="num" title="Số câu đúng (lần trả lời gần nhất) trên số câu đã làm">Đúng / đã làm</th>
                <th>Tiến độ</th>
              </tr>
            </thead>
            <tbody>
              {CHAPTERS.map((ch) => {
                const c = measure(
                  questionsOfChapter(ch.id).map((q) => q.id),
                  progress,
                )
                return (
                  <tr key={ch.id}>
                    <td>
                      <b className="pixel-font" style={{ fontSize: 20 }}>
                        {ch.roman}
                      </b>{' '}
                      <span className="muted" style={{ fontSize: 12 }}>
                        {ch.title}
                      </span>
                    </td>
                    <td className="num">{c.total}</td>
                    <td className="num">{c.done}</td>
                    <td className="num">{c.done ? `${c.correct}/${c.done}` : '—'}</td>
                    <td className="bar">
                      <ProgressBar value={c.done} max={c.total} thin label={`Tiến độ chương ${ch.roman}`} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </PixelWindow>

      {progress.sessions.length > 0 && (
        <>
          <div style={{ height: 28 }} />
          <PixelWindow title="Lịch sử làm bài" icon={<Chart />}>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Thời điểm</th>
                    <th>Chế độ</th>
                    <th>Bài</th>
                    <th className="num">Điểm</th>
                    <th className="num">Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {progress.sessions.slice(0, 25).map((s) => (
                    <tr key={s.id + s.finishedAt}>
                      <td style={{ whiteSpace: 'nowrap' }}>{new Date(s.finishedAt).toLocaleString('vi-VN')}</td>
                      <td>{MODE_LABEL[s.mode]}</td>
                      <td>{s.label}</td>
                      <td className="num">
                        {s.correct}/{s.total}
                      </td>
                      <td className="num">{Math.round(s.durationSec / 60)}′</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </PixelWindow>
        </>
      )}

      {confirmReset && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Xóa dữ liệu" onClick={() => setConfirmReset(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(440px, 100%)' }}>
            <PixelWindow title="Xóa toàn bộ dữ liệu?" icon={<Trash />} onClose={() => setConfirmReset(false)} bodyClassName="empty">
              <Cat mood="sad" />
              <p>Tiến độ, câu sai, điểm và bài đang làm dở trên trình duyệt này sẽ bị xóa và không khôi phục được.</p>
              <div className="quiz__actions" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn btn--ghost" onClick={() => setConfirmReset(false)} autoFocus>
                  Hủy
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    resetProgress()
                    setConfirmReset(false)
                  }}
                >
                  <Trash /> Xóa hết
                </button>
              </div>
            </PixelWindow>
          </div>
        </div>
      )}
    </div>
  )
}
