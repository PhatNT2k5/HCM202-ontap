import { ArrowLeft, ArrowRight, FastForward, Flag, Image as ImageIcon, Keyboard, LayoutGrid, RotateCcw, Send } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { QUESTION_BY_ID, hasSourceImage, optionLetters } from '../../data/catalog'
import type { Letter, Question } from '../../data/types'
import { Breadcrumb } from '../../design/components/Breadcrumb'
import { Button } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { Dialog } from '../../design/components/Dialog'
import { ProgressBar } from '../../design/components/ProgressBar'
import { cn } from '../../lib/cn'
import { addSessionRecord, recordAnswer, recordAnswers, saveSession, type SavedSession } from '../progress/progressStore'
import { masteryNow } from '../progress/useMastery'
import { playSfx } from '../sound/sound'
import { AUTO_NEXT_DELAYS, formatDelay, setAutoNext, setAutoNextDelay, shouldAutoAdvance, useAutoNext } from './autoNext'
import { Explanation } from './Explanation'
import { preloadExplanations } from './explanations'
import { isCorrect } from './grading'
import { MODE_LABEL, parentCrumb, runCrumbs } from './links'
import { MockClock } from './MockClock'
import { Navigator } from './Navigator'
import { QuestionCard } from './QuestionCard'
import { missedIds, nextRound, repeatsUntilRight, roundOf, scoredRun } from './rounds'
import { buildResult, keyAction, mockAnswerResults, mockPick, recordOf, type FinishReason, type QuizResult } from './runner'
import { toggleFlag, toggleLetter } from './session'
import { SourceImageDialog } from './SourceImageDialog'

/** modes whose run label does not already say what kind of run it is */
const SHOW_MODE = new Set<SavedSession['mode']>(['exam', 'chapter', 'teacher', 'timeline'])

interface QuizRunnerProps {
  initial: SavedSession
  onFinish: (result: QuizResult, masteryBefore: number) => void
}

export function QuizRunner({ initial, onFinish }: QuizRunnerProps) {
  const [session, setSession] = useState<SavedSession>(initial)
  const [pendingState, setPendingState] = useState<{ id: string; letters: Letter[] }>({ id: '', letters: [] })
  const [imageOpen, setImageOpen] = useState(false)
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const [masteryBefore] = useState(masteryNow)
  /** the question graded last, so auto-advance only follows a fresh answer */
  const [justGradedId, setJustGradedId] = useState<string | null>(null)
  const { enabled: autoNext, delayMs } = useAutoNext()
  const finishedRef = useRef(false)
  const feedbackRef = useRef<HTMLDivElement>(null)

  const isMock = session.mode === 'mock'
  useEffect(() => {
    preloadExplanations()
  }, [])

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
  const flagged = session.flagged ?? []
  const isFlagged = flagged.includes(question.id)

  // persist every change (and a fresh session on mount) outside of render
  useEffect(() => {
    if (!finishedRef.current) saveSession(session)
  }, [session])

  const pending = useMemo(() => (pendingState.id === question.id ? pendingState.letters : []), [pendingState, question.id])
  const answeredCount = Object.keys(session.answers).length
  const correctCount = questions.filter((q) => isCorrect(q, session.answers[q.id])).length

  const repeats = repeatsUntilRight(session)
  const round = roundOf(session)
  /** wrong or blank in this round; in a part run they come back as the next round */
  const missed = useMemo(() => (repeats ? missedIds(questions, session.answers) : []), [repeats, questions, session.answers])

  const finish = useCallback(
    (reason: FinishReason) => {
      if (finishedRef.current) return
      finishedRef.current = true
      const now = Date.now()
      if (session.mode === 'mock') recordAnswers(mockAnswerResults(questions, session.answers))
      // after rounds of re-doing, the result covers the whole part
      const scored = scoredRun(session).ids.map((id) => QUESTION_BY_ID.get(id)).filter((q): q is Question => Boolean(q))
      const result = buildResult(session, scored, now, reason)
      addSessionRecord(recordOf(result, now))
      // kept (finished) so reloading the result page shows it again; the next run of this list replaces it
      saveSession({ ...session, finished: true })
      onFinish(result, masteryBefore)
    },
    [session, questions, onFinish, masteryBefore],
  )

  const goTo = useCallback(
    (i: number) => {
      setJustGradedId(null) // any move ends the "just answered" moment
      setSession((prev) => ({ ...prev, index: Math.max(0, Math.min(total - 1, i)) }))
    },
    [total],
  )

  const grade = useCallback(
    (letters: Letter[]) => {
      if (session.answers[question.id] || letters.length === 0) return
      const correct = isCorrect(question, letters)
      playSfx(correct ? 'correct' : 'wrong')
      recordAnswer(question.id, correct)
      setJustGradedId(question.id)
      setSession((prev) => ({ ...prev, answers: { ...prev.answers, [question.id]: letters } }))
    },
    [question, session.answers],
  )

  const pick = useCallback(
    (letter: Letter) => {
      if (!optionLetters(question).includes(letter)) return
      if (isMock) {
        setSession((prev) => ({ ...prev, answers: mockPick(prev.answers, question, letter) }))
        return
      }
      if (graded) return
      if (multi) setPendingState({ id: question.id, letters: toggleLetter(pending, letter, true) })
      else grade([letter])
    },
    [question, isMock, multi, graded, pending, grade],
  )

  const isLast = index === total - 1
  const primary = useCallback(() => {
    if (!isMock && !graded) {
      if (multi && pending.length) grade(pending)
      return
    }
    if (!isLast) goTo(index + 1)
    else if (isMock) setConfirmSubmit(true)
    else if (missed.length > 0) {
      setJustGradedId(null)
      setSession((prev) => nextRound(prev, missed))
      window.scrollTo({ top: 0 })
    } else finish('done')
  }, [isMock, multi, graded, pending, grade, isLast, finish, goTo, index, missed])

  const flag = useCallback(() => setSession((prev) => toggleFlag(prev, question.id)), [question.id])
  const canShowImage = hasSourceImage(question)

  // keyboard: 1–4 / A–D pick, Enter confirm or next, ←/→ move, I image, G explanation, F flag
  const handlers = useRef({ pick, primary, goTo, index, flag, canShowImage, isMock, autoNext })
  useEffect(() => {
    handlers.current = { pick, primary, goTo, index, flag, canShowImage, isMock, autoNext }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
      const target = e.target instanceof HTMLElement ? e.target : null
      const action = keyAction({
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        targetTag: target?.tagName,
        targetHandlesEnter: Boolean(target?.closest('a, summary, [data-native-enter]')),
      })
      if (!action) return
      const h = handlers.current
      e.preventDefault()
      switch (action.kind) {
        case 'pick':
          h.pick(action.letter)
          break
        case 'primary':
          h.primary()
          break
        case 'next':
          h.goTo(h.index + 1)
          break
        case 'prev':
          h.goTo(h.index - 1)
          break
        case 'image':
          if (h.canShowImage) setImageOpen(true)
          break
        case 'explain': {
          const details = document.querySelector<HTMLDetailsElement>('details[data-explain]')
          if (details) details.open = !details.open
          break
        }
        case 'flag':
          h.flag()
          break
        case 'autoNext':
          if (!h.isMock) setAutoNext(!h.autoNext)
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // on phones the feedback sits below the fold
  useEffect(() => {
    if (graded) feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [graded, question.id])

  const picked = isMock ? (submitted ?? []) : graded ? submitted : pending
  const correctNow = graded && isCorrect(question, submitted)
  const advancing = shouldAutoAdvance({ enabled: autoNext, isMock, isLast, correct: correctNow, justGradedId, questionId: question.id })

  // leaving the question (or switching the option off) cancels the pending move
  useEffect(() => {
    if (!advancing) return
    const id = window.setTimeout(() => goTo(index + 1), delayMs)
    return () => window.clearTimeout(id)
  }, [advancing, goTo, index, delayMs])

  let primaryLabel = 'Câu tiếp'
  if (!isMock && !graded) primaryLabel = multi ? 'Kiểm tra' : 'Chọn một đáp án'
  else if (isLast) primaryLabel = isMock ? 'Nộp bài' : missed.length > 0 ? `Làm lại ${missed.length} câu chưa đúng` : repeats ? 'Hoàn thành phần' : 'Xem kết quả'
  const primaryDisabled = !isMock && !graded && (!multi || pending.length === 0)

  const unanswered = total - answeredCount
  const flaggedCount = new Set(flagged.filter((id) => session.questionIds.includes(id))).size

  const sidePanel = (
    <>
      <div className="mb-4 flex items-baseline justify-between">
        <h2 className="font-display text-base font-semibold">Danh sách câu</h2>
        <span className="text-sm text-ink-muted tabular-nums">
          {isMock ? `Đã chọn ${answeredCount}/${total}` : `Đúng ${correctCount}/${answeredCount}`}
        </span>
      </div>
      <Navigator
        questions={questions}
        answers={session.answers}
        flagged={flagged}
        index={index}
        isMock={isMock}
        onGo={(i) => {
          goTo(i)
          setListOpen(false)
        }}
      />
      <div className="mt-5 border-t border-line pt-4">
        {isMock ? (
          <Button variant="solid" className="w-full" icon={<Send />} onClick={() => setConfirmSubmit(true)}>
            Nộp bài
          </Button>
        ) : (
          <Button variant="outline" className="w-full" onClick={() => finish('quit')}>
            {repeats ? 'Dừng phần này, xem kết quả' : 'Kết thúc và xem kết quả'}
          </Button>
        )}
      </div>
    </>
  )

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 pt-4 pb-28 md:px-8 md:pt-7 lg:pb-12">
      {/* the clock must stay in view during a timed run, also while scrolling long options on a phone */}
      <header
        className={cn(
          'mb-5',
          isMock && 'sticky top-0 z-20 -mx-4 bg-canvas/95 px-4 pt-2 pb-3 backdrop-blur md:-mx-8 md:px-8',
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="hidden md:block">
              <Breadcrumb items={runCrumbs(session.mode, session.label, session.examId)} />
            </div>
            <a href={parentCrumb(session.mode, session.examId).href} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted md:hidden">
              <ArrowLeft className="size-4" aria-hidden="true" /> {parentCrumb(session.mode, session.examId).label}
            </a>
            <h1 className="mt-1 truncate font-display text-xl font-semibold md:text-2xl">
              {session.label}
              {SHOW_MODE.has(session.mode) && (
                <span className="ml-2 align-middle text-sm font-medium text-ink-muted">· {MODE_LABEL[session.mode]}</span>
              )}
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {session.deadline !== undefined && <MockClock deadline={session.deadline} onExpire={() => finish('timeout')} />}
            <span className="font-display text-lg font-semibold tabular-nums" aria-label={`Câu ${index + 1} trên ${total}`}>
              {index + 1}
              <span className="text-ink-muted">/{total}</span>
            </span>
          </div>
        </div>
        <ProgressBar value={answeredCount} max={total} label="Số câu đã làm" className="mt-3" />
        {repeats && (
          <p className={cn('mt-3 flex items-start gap-2 rounded-md text-sm', round > 1 ? 'bg-warn-soft px-3 py-2 text-ink' : 'text-ink-muted')}>
            {round > 1 && <RotateCcw className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden="true" />}
            <span>
              {round > 1 ? (
                <>
                  <b className="font-display">Vòng {round}:</b> làm lại {total} câu chưa đúng trong {session.partIds?.length ?? total} câu của phần. Còn
                  sai thì có vòng tiếp theo.
                </>
              ) : (
                'Câu nào sai sẽ được làm lại ở vòng sau; đúng hết mới tính là hoàn thành phần.'
              )}
            </span>
          </p>
        )}
      </header>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8">
        <article aria-label={`Câu ${index + 1}`} className="min-w-0">
          <Card className="p-5 md:p-8">
            <QuestionCard question={question} number={index + 1} picked={picked} reveal={graded ? 'graded' : 'none'} mock={isMock} onPick={pick} />

            {graded && (
              <div
                ref={feedbackRef}
                role="status"
                className={cn(
                  'mt-5 flex scroll-mb-28 items-start gap-3 rounded-md px-4 py-3 lg:scroll-mb-6',
                  correctNow ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad',
                )}
              >
                <p>
                  <b className="font-display text-base">{correctNow ? '✓ Chính xác.' : '✕ Chưa đúng.'}</b>{' '}
                  <span className="text-ink">
                    {correctNow
                      ? `Đáp án ${question.answer.join(', ')}.${advancing ? ' Đang chuyển sang câu tiếp…' : ''}`
                      : `Bạn chọn ${submitted.join(', ')}, đáp án đúng là ${question.answer.join(', ')}. Câu này đã vào danh sách ôn câu sai.`}
                  </span>
                </p>
              </div>
            )}
            {graded && (
              <div className="mt-3">
                <Explanation key={question.id} question={question} picked={submitted} />
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {canShowImage && (
                <Button variant="ghost" size="sm" icon={<ImageIcon />} onClick={() => setImageOpen(true)} title="Xem ảnh gốc (phím I)">
                  Ảnh gốc
                </Button>
              )}
              <Button variant="ghost" size="sm" icon={<Flag className={cn(isFlagged && 'fill-warn text-warn')} />} aria-pressed={isFlagged} onClick={flag} title="Đánh dấu để xem lại (phím F)">
                {isFlagged ? 'Đã đánh dấu' : 'Đánh dấu'}
              </Button>
              {!isMock && (
                <Button
                  variant={autoNext ? 'soft' : 'ghost'}
                  size="sm"
                  icon={<FastForward className={cn(autoNext && 'text-accent-ink')} />}
                  aria-pressed={autoNext}
                  onClick={() => setAutoNext(!autoNext)}
                  title="Trả lời đúng thì tự chuyển sang câu tiếp (phím N)"
                >
                  Tự qua câu khi đúng: {autoNext ? 'bật' : 'tắt'}
                </Button>
              )}
              {!isMock && autoNext && (
                <label className="inline-flex items-center gap-2 text-sm text-ink-muted">
                  <span>Chờ</span>
                  <select
                    value={delayMs}
                    onChange={(e) => setAutoNextDelay(Number(e.target.value))}
                    aria-label="Thời gian chờ trước khi tự qua câu"
                    className="h-9 rounded-sm border border-line bg-surface px-2 text-sm font-medium text-ink focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    {AUTO_NEXT_DELAYS.map((ms) => (
                      <option key={ms} value={ms}>
                        {formatDelay(ms)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </Card>

          {/* actions: inline on wide screens, a fixed bar on phones */}
          <div
            className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-2 border-t border-line bg-rail px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] md:left-[84px] lg:static lg:mt-5 lg:border-0 lg:bg-transparent lg:p-0"
          >
            <Button variant="outline" onClick={() => goTo(index - 1)} disabled={index === 0} aria-label="Câu trước" icon={<ArrowLeft />}>
              <span className="max-sm:hidden">Câu trước</span>
            </Button>
            <Button variant="soft" className="lg:hidden" icon={<LayoutGrid />} onClick={() => setListOpen(true)} aria-haspopup="dialog">
              {index + 1}/{total}
            </Button>
            <span className="flex-1" />
            {isMock && !isLast && (
              <Button variant="ghost" className="max-lg:hidden" icon={<Send />} onClick={() => setConfirmSubmit(true)}>
                Nộp bài
              </Button>
            )}
            <Button variant={primaryDisabled ? 'soft' : 'accent'} onClick={primary} disabled={primaryDisabled} trailing={<ArrowRight />} data-native-enter>
              {primaryLabel}
            </Button>
          </div>
        </article>

        <aside aria-label="Tiến độ bài làm" className="hidden lg:block">
          <Card className="sticky top-6 p-5">
            {sidePanel}
            <details className="mt-4 text-sm text-ink-muted">
              <summary className="flex cursor-pointer items-center gap-2 font-medium">
                <Keyboard className="size-4" aria-hidden="true" /> Phím tắt
              </summary>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                <dt>1–4 / A–D</dt>
                <dd>chọn đáp án</dd>
                <dt>Enter</dt>
                <dd>{isMock ? 'câu tiếp' : 'kiểm tra, câu tiếp'}</dd>
                <dt>← →</dt>
                <dd>chuyển câu</dd>
                <dt>F</dt>
                <dd>đánh dấu câu</dd>
                <dt>I</dt>
                <dd>xem ảnh gốc</dd>
                {!isMock && (
                  <>
                    <dt>G</dt>
                    <dd>mở giải thích</dd>
                    <dt>N</dt>
                    <dd>bật/tắt tự qua câu khi đúng</dd>
                  </>
                )}
              </dl>
            </details>
          </Card>
        </aside>
      </div>

      <Dialog open={listOpen} onClose={() => setListOpen(false)} title="Danh sách câu" placement="sheet">
        {sidePanel}
      </Dialog>

      <SourceImageDialog question={imageOpen ? question : null} onClose={() => setImageOpen(false)} showAnswer={!isMock} />

      <Dialog open={confirmSubmit} onClose={() => setConfirmSubmit(false)} title="Nộp bài?">
        <p className="text-[15px]">
          Bạn đã chọn <b>{answeredCount}</b>/{total} câu.
          {unanswered > 0 && ` Còn ${unanswered} câu chưa chọn sẽ tính là sai.`}
          {flaggedCount > 0 && ` Có ${flaggedCount} câu đang đánh dấu để xem lại.`}
        </p>
        <p className="mt-2 text-sm text-ink-muted">Sau khi nộp, đáp án và điểm sẽ hiện ra; không sửa được nữa.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirmSubmit(false)}>
            Làm tiếp
          </Button>
          <Button variant="solid" icon={<Send />} onClick={() => finish('done')} autoFocus>
            Nộp bài
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
