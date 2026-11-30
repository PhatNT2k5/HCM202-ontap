import { useState, type FormEvent } from 'react'
import { Cat, Decor } from '../../components/art'
import { ArrowLeft, ArrowRight, Clock, Shuffle } from '../../components/icons'
import { PixelWindow } from '../../components/PixelWindow'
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
            <button key={c} type="button" className="btn btn--sm btn--ghost" aria-pressed={Number(count) === c} onClick={() => setCount(String(c))}>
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
              className="btn btn--sm btn--ghost"
              aria-pressed={chapters.includes(c.id)}
              onClick={() => toggle(c.id)}
              title={c.title}
            >
              {c.roman}
            </button>
          ))}
          <button type="button" className="btn btn--sm btn--soft" onClick={() => setChapters(CHAPTERS.map((c) => c.id))}>
            Tất cả
          </button>
        </div>
      </div>
      <label className="check field">
        <input type="checkbox" checked={skipUncertain} onChange={(e) => setSkipUncertain(e.target.checked)} />
        Bỏ qua các câu có đáp án chưa chắc
      </label>
      <p className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
        Ngân hàng phù hợp: <b>{pool}</b> câu → sẽ bốc <b>{Math.min(n, pool)}</b> câu.
      </p>
      <button type="submit" className="btn" disabled={pool === 0}>
        <Shuffle /> Bắt đầu trộn <ArrowRight />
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
      <p className="muted" style={{ fontSize: 13, marginBottom: 16 }}>
        Giống đề thật: {MOCK_DEFAULTS.questions} câu, {MOCK_DEFAULTS.minutes} phút. Không hiện đúng/sai cho đến khi nộp bài; hết giờ sẽ tự nộp.
      </p>
      <button type="submit" className="btn">
        <Clock /> Bắt đầu thi <ArrowRight />
      </button>
    </form>
  )
}

export function SetupPage({ params }: { params: URLSearchParams }) {
  const mode = params.get('mode') === 'mock' ? 'mock' : 'random'
  return (
    <div className="container setup">
      <Decor
        items={[
          { name: 'sparkle', top: '20px', right: '-12px', size: 22, anim: 'twinkle', wide: true },
          { name: 'flower-4', top: '240px', left: '-40px', size: 34, wide: true },
        ]}
      />
      <a className="btn btn--sm btn--ghost" href={href('/')} style={{ marginBottom: 18 }}>
        <ArrowLeft /> Trang chủ
      </a>
      <div className="setup__layout">
        <PixelWindow title={mode === 'mock' ? 'Thi thử hẹn giờ' : 'Trộn ngẫu nhiên'} icon={mode === 'mock' ? <Clock /> : <Shuffle />}>
          <span className="tag">{mode === 'mock' ? 'Thi thử' : 'Ôn tập'}</span>
          <h2 style={{ margin: '12px 0 22px' }}>{mode === 'mock' ? 'Cấu hình bài thi' : 'Trộn N câu'}</h2>
          {mode === 'mock' ? <MockSetup /> : <RandomSetup />}
        </PixelWindow>
        <div className="card setup__cat" aria-hidden="true">
          <Cat mood={mode === 'mock' ? 'read' : 'sit'} className="bob" />
        </div>
      </div>
    </div>
  )
}
