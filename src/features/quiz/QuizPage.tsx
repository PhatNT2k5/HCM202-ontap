import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Cat, Decor } from '../../components/art'
import { ArrowLeft, ArrowRight, Clock, Flag, Image as ImageIcon, Keyboard, Music, Undo, Volume3, VolumeX } from '../../components/icons'
import { ImageModal } from '../../components/ImageModal'
import { PixelWindow } from '../../components/PixelWindow'
import { ProgressBar } from '../../components/ProgressBar'
import { QUESTION_BY_ID, isCorrect, optionLetters } from '../../data/catalog'
import type { Letter, Question } from '../../data/types'
import { LETTERS } from '../../data/types'
import { href } from '../../lib/router'
import {
  addSessionRecord,
  dropSession,
  getProgress,
  recordAnswer,
  recordAnswers,
  saveSession,
  type SavedSession,
} from '../progress/progressStore'
import { playSfx, toggleMusic, toggleSfx, useSoundSettings } from '../sound/sound'
import { ResultView, type QuizResult } from './ResultView'
import { QuestionView } from './QuestionView'
import { configFromParams, createSession, formatClock, sessionKey, type QuizConfig } from './session'

type Phase =
  | { kind: 'invalid' }
  | { kind: 'empty'; config: QuizConfig }
  | { kind: 'prompt'; config: QuizConfig; saved: SavedSession }
  | { kind: 'playing'; session: SavedSession }
  | { kind: 'result'; result: QuizResult }

function initialPhase(params: URLSearchParams): Phase {
  const config = configFromParams(params)
  if (!config) return { kind: 'invalid' }
  const saved = getProgress().active[sessionKey(config)]
  const resumable = saved && !saved.finished
  // an untouched saved session is simply reused — nothing to ask about
  const untouchedFixedSet = (config.mode === 'exam' || config.mode === 'chapter') && Object.keys(saved?.answers ?? {}).length === 0
  if (resumable && (params.get('resume') === '1' || untouchedFixedSet)) {
    return { kind: 'playing', session: saved }
  }
  const hasAnswers = Object.keys(saved?.answers ?? {}).length > 0
  if (resumable && hasAnswers && (config.mode === 'exam' || config.mode === 'chapter' || config.mode === 'wrong')) {
    return { kind: 'prompt', config, saved }
  }
  const fresh = createSession(config)
  if (!fresh) return { kind: 'empty', config }
  // persisted by QuizRunner's effect — never write to the store during render
  return { kind: 'playing', session: fresh }
}

export function QuizPage({ params }: { params: URLSearchParams }) {
  const paramsKey = params.toString()
  const [phase, setPhase] = useState<Phase>(() => initialPhase(params))

  // re-initialise when the URL changes (e.g. "Làm lại" or another exam)
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    setPhase(initialPhase(new URLSearchParams(paramsKey)))
  }, [paramsKey])

  // once a session runs, mark the URL so a page reload resumes it instead of starting over
  const playing = phase.kind === 'playing'
  useEffect(() => {
    if (!playing) return
    const current = new URLSearchParams(paramsKey)
    if (current.get('resume') === '1') return
    current.set('resume', '1')
    window.history.replaceState(null, '', `#/quiz?${current.toString()}`)
  }, [playing, paramsKey])

  const startFresh = (config: QuizConfig) => {
    const fresh = createSession(config)
    if (!fresh) {
      setPhase({ kind: 'empty', config })
      return
    }
    setPhase({ kind: 'playing', session: fresh })
  }

  switch (phase.kind) {
    case 'invalid':
      return <Notice mood="sad" title="Không tìm thấy chế độ ôn" text="Đường dẫn không hợp lệ. Quay về trang chủ để chọn lại nhé." />
    case 'empty':
      return phase.config.mode === 'wrong' ? (
        <Notice mood="sleep" title="Chưa có câu sai nào" text="Tuyệt vời! Khi bạn trả lời sai, câu đó sẽ được gom vào đây để ôn lại." />
      ) : (
        <Notice mood="sleep" title="Không có câu hỏi" text="Bộ lọc hiện tại không có câu nào. Thử chọn chương khác nhé." />
      )
    case 'prompt': {
      const answered = Object.keys(phase.saved.answers).length
      return (
        <div className="container setup">
          <PixelWindow title={phase.saved.label} icon={<Undo />} bodyClassName="empty">
            <Cat mood="read" />
            <h3>Tiếp tục bài đang làm?</h3>
            <p className="muted">
              Bạn đã làm {answered}/{phase.saved.questionIds.length} câu, dừng ở câu {phase.saved.index + 1}.
            </p>
            <div className="quiz__actions" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn" onClick={() => setPhase({ kind: 'playing', session: phase.saved })} autoFocus>
                Tiếp tục <ArrowRight />
              </button>
              <button type="button" className="btn btn--ghost" onClick={() => startFresh(phase.config)}>
                Làm lại từ đầu
              </button>
            </div>
          </PixelWindow>
        </div>
      )
    }
    case 'playing':
      return (
        <QuizRunner
          key={`${phase.session.key}-${phase.session.startedAt}`}
          initial={phase.session}
          onFinish={(result) => setPhase({ kind: 'result', result })}
        />
      )
    case 'result':
      return (
        <ResultView
          result={phase.result}
          onRetry={() => {
            const config = configFromParams(new URLSearchParams(paramsKey))
            if (config) startFresh(config)
          }}
        />
      )
  }
}

function Notice({ mood, title, text }: { mood: 'sad' | 'sleep'; title: string; text: string }) {
  return (
    <div className="container setup">
      <PixelWindow title="Thông báo" bodyClassName="empty">
        <Cat mood={mood} />
        <h3>{title}</h3>
        <p className="muted">{text}</p>
        <a className="btn" href={href('/')}>
          Về trang chủ
        </a>
      </PixelWindow>
    </div>
  )
}

/* ───────────────────────── runner ───────────────────────── */

function QuizRunner({ initial, onFinish }: { initial: SavedSession; onFinish: (r: QuizResult) => void }) {
  const [session, setSession] = useState<SavedSession>(initial)
  const [pendingState, setPendingState] = useState<{ id: string; letters: Letter[] }>({ id: '', letters: [] })
  const [showImage, setShowImage] = useState(false)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const finishedRef = useRef(false)
  const navRef = useRef<HTMLDivElement>(null)
  const feedbackRef = useRef<HTMLDivElement>(null)

  const isMock = session.mode === 'mock'
  const questions = useMemo(
    () => session.questionIds.map((id) => QUESTION_BY_ID.get(id)).filter((q): q is Question => Boolean(q)),
    [session.questionIds],
  )
  const total = questions.length
  const index = Math.min(session.index, total - 1)
  const question = questions[index]
  const submitted = session.answers[question.id]
  const graded = !isMock && submitted !== undefined
  const multi = question.answer.length > 1

  const update = useCallback((patch: Partial<SavedSession>) => {
    setSession((prev) => ({ ...prev, ...patch }))
  }, [])

  // persist every change (and the fresh session on mount) outside of render
  useEffect(() => {
    if (!finishedRef.current) saveSession(session)
  }, [session])

  // pending multi-select picks belong to one question; moving away discards them
  const pending = useMemo(
    () => (pendingState.id === question.id ? pendingState.letters : []),
    [pendingState, question.id],
  )

  const answeredCount = Object.keys(session.answers).length
  const correctCount = questions.filter((q) => session.answers[q.id] && isCorrect(q, session.answers[q.id])).length

  const finish = useCallback(
    (reason: 'done' | 'timeout' | 'quit') => {
      if (finishedRef.current) return
      finishedRef.current = true
      if (session.mode === 'mock') {
        recordAnswers(
          questions
            .filter((q) => session.answers[q.id])
            .map((q) => ({ id: q.id, correct: isCorrect(q, session.answers[q.id]) })),
        )
      }
      const result: QuizResult = {
        session,
        questions,
        correct: questions.filter((q) => session.answers[q.id] && isCorrect(q, session.answers[q.id])).length,
        answered: Object.keys(session.answers).length,
        durationSec: Math.round((Date.now() - session.startedAt) / 1000),
        reason,
      }
      addSessionRecord({
        id: `${session.key}-${session.startedAt}`,
        mode: session.mode,
        label: session.label,
        examId: session.examId,
        chapter: session.chapter,
        total: questions.length,
        correct: result.correct,
        answered: result.answered,
        durationSec: result.durationSec,
        finishedAt: Date.now(),
      })
      dropSession(session.key)
      onFinish(result)
    },
    [session, questions, onFinish],
  )

  // mock-exam countdown
  useEffect(() => {
    if (!session.deadline) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [session.deadline])

  useEffect(() => {
    if (session.deadline && now >= session.deadline) finish('timeout')
  }, [now, session.deadline, finish])

  const secondsLeft = session.deadline ? Math.ceil((session.deadline - now) / 1000) : null
  useEffect(() => {
    if (secondsLeft === null || secondsLeft <= 0) return
    if (secondsLeft <= 10) playSfx('tick')
    else if (secondsLeft === 300 || secondsLeft === 60) playSfx('warning')
  }, [secondsLeft])

  // keep the current number visible inside the scrollable navigator
  useEffect(() => {
    const grid = navRef.current
    const current = grid?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!grid || !current) return
    const top = current.offsetTop - grid.offsetTop
    if (top < grid.scrollTop || top + current.offsetHeight > grid.scrollTop + grid.clientHeight) {
      grid.scrollTop = top - grid.clientHeight / 2
    }
  }, [index])

  const goTo = useCallback(
    (i: number) => {
      const target = Math.max(0, Math.min(total - 1, i))
      if (target !== index) playSfx('nav')
      update({ index: target })
    },
    [update, total, index],
  )

  const openImage = useCallback(() => {
    playSfx('open')
    setShowImage(true)
  }, [])

  const grade = useCallback(
    (letters: Letter[]) => {
      if (session.answers[question.id] || letters.length === 0) return
      const correct = isCorrect(question, letters)
      playSfx(correct ? 'correct' : 'wrong')
      recordAnswer(question.id, correct)
      update({ answers: { ...session.answers, [question.id]: letters } })
    },
    [question, session.answers, update],
  )

  const pick = useCallback(
    (letter: Letter) => {
      if (!optionLetters(question).includes(letter)) return
      if (isMock) {
        const current = session.answers[question.id] ?? []
        const next = multi
          ? current.includes(letter)
            ? current.filter((l) => l !== letter)
            : [...current, letter].sort()
          : [letter]
        const answers = { ...session.answers }
        if (next.length) answers[question.id] = next
        else delete answers[question.id]
        playSfx(next.includes(letter) ? 'select' : 'deselect')
        update({ answers })
        return
      }
      if (graded) return
      if (multi) {
        const next = pending.includes(letter) ? pending.filter((l) => l !== letter) : [...pending, letter].sort()
        playSfx(next.includes(letter) ? 'select' : 'deselect')
        setPendingState({ id: question.id, letters: next })
      } else {
        grade([letter])
      }
    },
    [question, isMock, multi, graded, pending, session.answers, update, grade],
  )

  const isLast = index === total - 1

  const primary = useCallback(() => {
    if (!isMock && multi && !graded) {
      if (pending.length) grade(pending)
      return
    }
    if (!isMock && !graded) return
    if (isLast) {
      if (isMock) setConfirmSubmit(true)
      else finish('done')
    } else {
      goTo(index + 1)
    }
  }, [isMock, multi, graded, pending, grade, isLast, finish, goTo, index])

  // keyboard shortcuts: A-D / 1-4 choose, Enter confirm/next, ←/→ move, I image
  const handlers = useRef({ pick, primary, goTo, index, showImage, confirmSubmit, openImage })
  useEffect(() => {
    handlers.current = { pick, primary, goTo, index, showImage, confirmSubmit, openImage }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const h = handlers.current
      if (h.showImage || h.confirmSubmit) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      const key = e.key.toUpperCase()
      const byNumber = ['1', '2', '3', '4'].indexOf(e.key)
      if ((LETTERS as readonly string[]).includes(key) || byNumber >= 0) {
        e.preventDefault()
        h.pick(byNumber >= 0 ? LETTERS[byNumber] : (key as Letter))
      } else if (e.key === 'Enter') {
        // a focused link keeps its native Enter; everything else is the quiz's primary action
        if (target?.closest('a, [data-native-enter]')) return
        e.preventDefault()
        h.primary()
      } else if (e.key === 'ArrowRight') {
        h.goTo(h.index + 1)
      } else if (e.key === 'ArrowLeft') {
        h.goTo(h.index - 1)
      } else if (key === 'I') {
        h.openImage()
      } else if (key === 'M') {
        toggleMusic()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // on small screens the feedback + next button sit below the fold
  useEffect(() => {
    if (graded) feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [graded, question.id])

  const picked = isMock ? (submitted ?? []) : graded ? submitted : pending
  const correctNow = graded ? isCorrect(question, submitted) : false
  const remaining = session.deadline ? session.deadline - now : 0

  let primaryLabel = 'Câu tiếp'
  if (!isMock && multi && !graded) primaryLabel = 'Kiểm tra'
  else if (isLast) primaryLabel = isMock ? 'Nộp bài' : 'Xem kết quả'

  return (
    <div className="container quiz">
      <Decor
        items={[
          { name: 'sparkle', top: '8px', right: '-8px', size: 22, anim: 'twinkle', wide: true },
          { name: 'flower-2', top: '420px', left: '-34px', size: 30, wide: true },
        ]}
      />
      <div className="quiz__top">
        <a className="btn btn--sm btn--ghost" href={href('/')} aria-label="Thoát về trang chủ">
          <ArrowLeft /> Thoát
        </a>
        <span className="tag">{isMock ? 'Thi thử' : session.mode === 'wrong' ? 'Ôn câu sai' : 'Ôn tập'}</span>
        <span className="quiz__counter">{session.label}</span>
        <span className="quiz__spacer" />
        {session.deadline && (
          <span className={`timer ${remaining < 5 * 60_000 ? 'timer--low' : ''}`} role="timer" aria-label="Thời gian còn lại">
            <Clock /> {formatClock(remaining)}
          </span>
        )}
      </div>

      <div className="quiz__layout">
        <div>
          <PixelWindow
            title={`Câu ${index + 1} / ${total}`}
            actions={
              <button type="button" className="btn btn--sm btn--ghost" onClick={openImage} data-silent="1" title="Xem ảnh gốc (phím I)">
                <ImageIcon /> <span className="nav__label">Ảnh gốc</span>
              </button>
            }
          >
            <QuestionView question={question} picked={picked} reveal={graded ? 'graded' : 'none'} onPick={pick} />

            {graded && (
              <div className={`feedback ${correctNow ? 'feedback--good' : ''}`} role="status" aria-live="polite">
                <div className="feedback__cat">
                  <Cat mood={correctNow ? 'happy' : 'sad'} className={correctNow ? 'bob' : ''} />
                </div>
                <div>
                  <div className="feedback__title">{correctNow ? 'Chính xác!' : 'Chưa đúng rồi…'}</div>
                  <p className="feedback__text">
                    {correctNow ? 'Mèo nhảy múa vì bạn! ' : `Bạn chọn ${submitted.join(', ')}. `}
                    Đáp án đúng: <b>{question.answer.join(', ')}</b>
                    {!correctNow && ' — câu này đã được thêm vào mục Ôn câu sai.'}
                  </p>
                </div>
              </div>
            )}

            <div className="quiz__actions" ref={feedbackRef}>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => goTo(index - 1)} disabled={index === 0}>
                <ArrowLeft /> Trước
              </button>
              <span className="grow" />
              {isMock && (
                <button type="button" className="btn btn--soft btn--sm" onClick={() => setConfirmSubmit(true)}>
                  <Flag /> Nộp bài
                </button>
              )}
              <button
                type="button"
                className="btn"
                onClick={primary}
                disabled={!isMock && !graded && (!multi || pending.length === 0)}
              >
                {primaryLabel} <ArrowRight />
              </button>
            </div>
          </PixelWindow>
        </div>

        <aside className="side">
          <div className="card" style={{ padding: 16 }}>
            {isMock ? (
              <div className="score-mini">
                <span>Đã làm</span>
                <b>
                  {answeredCount}/{total}
                </b>
              </div>
            ) : (
              <div className="score-mini">
                <span>Điểm</span>
                <b>
                  {correctCount}/{answeredCount}
                </b>
              </div>
            )}
            <div style={{ margin: '10px 0 12px' }}>
              <ProgressBar value={answeredCount} max={total} label="Tiến độ" />
            </div>
            <div className="navgrid" aria-label="Danh sách câu" ref={navRef}>
              {questions.map((q, i) => {
                const ans = session.answers[q.id]
                const state = !ans ? '' : isMock ? 'answered' : isCorrect(q, ans) ? 'correct' : 'wrong'
                return (
                  <button
                    key={q.id}
                    type="button"
                    data-state={state}
                    aria-current={i === index}
                    aria-label={`Câu ${i + 1}`}
                    onClick={() => goTo(i)}
                  >
                    {i + 1}
                  </button>
                )
              })}
            </div>
            <div className="legend">
              {isMock ? (
                <span>
                  <i style={{ background: 'var(--tint-strong)' }} />
                  Đã chọn
                </span>
              ) : (
                <>
                  <span>
                    <i style={{ background: 'var(--accent-soft)' }} />
                    Đúng
                  </span>
                  <span>
                    <i style={{ background: 'repeating-linear-gradient(-45deg, var(--tint-strong) 0 3px, var(--card) 3px 6px)' }} />
                    Sai
                  </span>
                </>
              )}
            </div>
            {!isMock && (
              <button type="button" className="btn btn--ghost btn--sm btn--block" style={{ marginTop: 14 }} onClick={() => finish('quit')}>
                <Flag /> Kết thúc & xem kết quả
              </button>
            )}
          </div>

          <div className="card keys" style={{ padding: 16 }}>
            <div className="pixel-font" style={{ fontSize: 20, textTransform: 'uppercase', gap: 8 }}>
              <Keyboard style={{ width: 20, height: 20 }} /> Phím tắt
            </div>
            <div>
              <span className="kbd">A</span>
              <span className="kbd">B</span>
              <span className="kbd">C</span>
              <span className="kbd">D</span> chọn đáp án
            </div>
            <div>
              <span className="kbd">Enter</span> {isMock ? 'câu tiếp' : 'kiểm tra / câu tiếp'}
            </div>
            <div>
              <span className="kbd">←</span>
              <span className="kbd">→</span> chuyển câu
            </div>
            <div>
              <span className="kbd">I</span> xem ảnh gốc
            </div>
            <div>
              <span className="kbd">M</span> bật/tắt nhạc nền
            </div>
            <SoundControls />
          </div>
        </aside>
      </div>

      {showImage && <ImageModal question={question} onClose={() => setShowImage(false)} />}

      {confirmSubmit && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Xác nhận nộp bài" onClick={() => setConfirmSubmit(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(460px, 100%)' }}>
            <PixelWindow title="Nộp bài?" icon={<Flag />} onClose={() => setConfirmSubmit(false)} bodyClassName="empty">
              <p>
                Bạn đã làm <b>{answeredCount}</b>/{total} câu.
                {answeredCount < total && ` Còn ${total - answeredCount} câu chưa chọn sẽ tính là sai.`}
              </p>
              <div className="quiz__actions" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn btn--ghost" onClick={() => setConfirmSubmit(false)}>
                  Làm tiếp
                </button>
                <button type="button" className="btn" onClick={() => finish('done')} autoFocus>
                  <Flag /> Nộp bài
                </button>
              </div>
            </PixelWindow>
          </div>
        </div>
      )}
    </div>
  )
}


function SoundControls() {
  const { sfx, music } = useSoundSettings()
  return (
    <div className="sound-row">
      <button type="button" className="btn btn--sm btn--ghost" onClick={toggleSfx} aria-pressed={sfx} data-silent="1">
        {sfx ? <Volume3 /> : <VolumeX />} Hiệu ứng
      </button>
      <button type="button" className="btn btn--sm btn--ghost" onClick={toggleMusic} aria-pressed={music} data-silent="1">
        <Music /> Nhạc
      </button>
    </div>
  )
}
