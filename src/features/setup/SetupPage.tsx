import { useState, type FormEvent } from 'react'
import { Cat } from '../../components/art'
import { ArrowLeft, Clock, Shuffle } from '../../components/icons'
import { Panel } from '../../components/Panel'
import { CHAPTERS, EXAMS, EXAM_BY_ID, MOCK_DEFAULTS, QUESTIONS } from '../../data/catalog'
import { href, navigate } from '../../lib/router'

const COUNTS = [10, 20, 30, 50, 100]

function clampInt(value: string, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function RandomSetup() {
  const [count, setCount] = useState('20')
  const [chapters, setChapters] = useState<number[]>(CHAPTERS.map((c) => c.id))
  const [skipUncertain, setSkipUncertain] = useState(false)

  const pool = QUESTIONS.filter((q) => chapters.includes(q.chapter) && (!skipUncertain || !q.uncertain)).length
  const n = clampInt(count, 1, Math.max(pool, 1), 20)

  const toggle = (id: number) =>
    setChapters((list) => (list.includes(id) ? list.filter((c) => c !== id) : [...list, id].sort()))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (pool === 0) return
    navigate('/quiz', {
      mode: 'random',
      n,
      ch: chapters.length === CHAPTERS.length ? undefined : chapters.join(','),
      skip: skipUncertain ? 1 : undefined,
    })
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <span className="field__label">Số câu</span>
        <div className="seg" role="group" aria-label="Số câu">
          {COUNTS.map((c) => (
            <button key={c} type="button" className="btn btn--sm" aria-pressed={Number(count) === c} onClick={() => setCount(String(c))}>
              {c}
            </button>
          ))}
          <input
            className="input"
            type="number"
            min={1}
            max={pool}
            value={count}
            onChange={(e) => setCount(e.target.value)}
            aria-label="Số câu tùy chọn"
          />
        </div>
      </div>
      <div className="field">
        <span className="field__label">Chương</span>
        <div className="seg" role="group" aria-label="Lọc theo chương">
          {CHAPTERS.map((c) => (
            <button
              key={c.id}
              type="button"
              className="btn btn--sm"
              aria-pressed={chapters.includes(c.id)}
              onClick={() => toggle(c.id)}
              title={c.title}
            >
              {c.roman}
            </button>
          ))}
          <button type="button" className="btn btn--sm" onClick={() => setChapters(CHAPTERS.map((c) => c.id))}>
            Tất cả
          </button>
        </div>
      </div>
      <label className="check field">
        <input type="checkbox" checked={skipUncertain} onChange={(e) => setSkipUncertain(e.target.checked)} />
        Bỏ qua các câu có đáp án chưa chắc
      </label>
      <p className="form-note">
        Có <b>{pool}</b> câu phù hợp, sẽ bốc <b>{Math.min(n, pool)}</b> câu.
      </p>
      <button type="submit" className="btn btn--primary" disabled={pool === 0}>
        <Shuffle /> Bắt đầu {Math.min(n, pool)} câu
      </button>
    </form>
  )
}

function MockSetup() {
  const [source, setSource] = useState('')
  const [count, setCount] = useState(String(MOCK_DEFAULTS.questions))
  const [minutes, setMinutes] = useState(String(MOCK_DEFAULTS.minutes))
  const exam = source ? EXAM_BY_ID.get(source) : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    navigate('/quiz', {
      mode: 'mock',
      exam: exam?.id,
      n: exam ? undefined : clampInt(count, 5, QUESTIONS.length, MOCK_DEFAULTS.questions),
      min: clampInt(minutes, 1, 180, MOCK_DEFAULTS.minutes),
    })
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label className="field__label" htmlFor="mock-source">
          Nguồn câu hỏi
        </label>
        <select
          id="mock-source"
          className="input"
          style={{ width: 'min(100%, 340px)' }}
          value={source}
          onChange={(e) => setSource(e.target.value)}
        >
          <option value="">Ngẫu nhiên từ toàn bộ ngân hàng</option>
          {EXAMS.map((ex) => (
            <option key={ex.id} value={ex.id}>
              Đề {ex.code} ({ex.questionIds.length} câu, đảo thứ tự)
            </option>
          ))}
        </select>
      </div>
      <div className="field" style={{ gridTemplateColumns: 'repeat(2, max-content)', columnGap: 24 }}>
        <label className="field__label" htmlFor="mock-count">
          Số câu
        </label>
        <label className="field__label" htmlFor="mock-min">
          Số phút
        </label>
        <input
          id="mock-count"
          className="input"
          type="number"
          min={5}
          max={QUESTIONS.length}
          value={exam ? exam.questionIds.length : count}
          disabled={Boolean(exam)}
          onChange={(e) => setCount(e.target.value)}
        />
        <input id="mock-min" className="input" type="number" min={1} max={180} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
      </div>
      <p className="form-note">
        Đề thật có {MOCK_DEFAULTS.questions} câu trong {MOCK_DEFAULTS.minutes} phút. Hết giờ bài sẽ tự nộp.
      </p>
      <button type="submit" className="btn btn--primary">
        <Clock /> Bắt đầu thi
      </button>
    </form>
  )
}

export function SetupPage({ params }: { params: URLSearchParams }) {
  const mode = params.get('mode') === 'mock' ? 'mock' : 'random'
  return (
    <div className="container page">
      <a className="btn btn--quiet btn--sm back-link" href={href('/')}>
        <ArrowLeft /> Trang chủ
      </a>
      <div className="setup">
        <Panel>
          <h1 className="page__title">{mode === 'mock' ? 'Thi thử hẹn giờ' : 'Trộn câu ngẫu nhiên'}</h1>
          <p className="page__lead">
            {mode === 'mock'
              ? 'Làm như phòng thi: không hiện đúng sai cho đến khi nộp bài.'
              : 'Bốc ngẫu nhiên từ ngân hàng câu hỏi, có đáp án ngay sau mỗi câu.'}
          </p>
          {mode === 'mock' ? <MockSetup /> : <RandomSetup />}
        </Panel>
        <Cat mood={mode === 'mock' ? 'read' : 'sit'} className="setup__cat" />
      </div>
    </div>
  )
}
