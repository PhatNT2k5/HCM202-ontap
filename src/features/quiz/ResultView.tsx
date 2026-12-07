import { ArrowRight, Check, Home, Image as ImageIcon, RefreshCw, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PageLayout } from '../../app/PageLayout'
import { hasSourceImage } from '../../data/catalog'
import type { Letter, Question } from '../../data/types'
import { Button, ButtonLink } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { LevelChip } from '../../design/components/LevelChip'
import { ScoreScale } from '../../design/components/ScoreScale'
import { href } from '../../lib/router'
import { Island } from '../island/Island'
import { formatScore10 } from '../progress/coverage'
import { useProgress } from '../progress/progressStore'
import { useMastery } from '../progress/useMastery'
import { playSfx } from '../sound/sound'
import { Explanation } from './Explanation'
import { missedQuestions } from './grading'
import { MODE_LABEL, retryNow, runCrumbs } from './links'
import { UncertainNote } from './QuestionCard'
import { splitParts } from './parts'
import { formatDuration, type QuizResult } from './runner'
import { fixedListIds } from './session'
import { SourceImageDialog } from './SourceImageDialog'

/** passing mark on the 0–100 scale (5/10, as in FE) */
const PASS = 50

const fmt = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })

function verdict(pct: number): { title: string; text: string } {
  if (pct >= 80) return { title: 'Rất tốt', text: 'Giữ nhịp này đến ngày thi. Ôn nốt vài câu sai bên dưới nếu còn.' }
  if (pct >= PASS) return { title: 'Đã đạt', text: 'Làm lại các câu sai bên dưới để kéo điểm lên trên 8.' }
  return { title: 'Cần ôn thêm', text: 'Xem lại các câu sai bên dưới, rồi làm lại riêng những câu đó.' }
}

function clearedVerdict(part: number, total: number, rounds: number): { title: string; text: string } {
  return {
    title: `Hoàn thành phần ${part}`,
    text:
      rounds > 1
        ? `Đã làm đúng cả ${total} câu sau ${rounds} vòng. Điểm tính theo lần làm đầu; các câu sai lần đầu ở bên dưới để xem lại.`
        : `Đúng cả ${total} câu ngay lần đầu.`,
  }
}

const optionText = (q: Question, letters: readonly Letter[]) => letters.map((l) => `${l}. ${q.options[l] ?? ''}`).join('; ')

interface ResultViewProps {
  result: QuizResult
  /** mastery score when the run was opened, to show what it changed; null when unknown (reloaded result) */
  masteryBefore: number | null
  /** sound only right after finishing, not when a reload shows the result again */
  fresh: boolean
  onRestart: () => void
}

export function ResultView({ result, masteryBefore, fresh, onRestart }: ResultViewProps) {
  const [imageFor, setImageFor] = useState<Question | null>(null)
  const summary = useMastery()
  const wrongTotal = useProgress((p) => p.wrong.length)
  const { session, questions, answers, score, durationSec, reason, rounds, cleared } = result
  const isMock = session.mode === 'mock'
  /** wrong the first time through; after rounds in a part they are already re-done */
  const missed = missedQuestions(questions, answers)
  const v = cleared ? clearedVerdict(session.part ?? 0, score.total, rounds) : verdict(score.percent)
  const unfinishedPart = session.part !== undefined && !isMock && !cleared
  const delta = masteryBefore === null ? null : Math.round((summary.score - masteryBefore) * 10) / 10
  const partCount = session.part ? splitParts(fixedListIds(session)).length : 0
  const nextPart = session.part && session.part < partCount ? session.part + 1 : null

  const played = useRef(false)
  useEffect(() => {
    if (!fresh || played.current) return
    played.current = true
    playSfx(score.percent >= 80 ? 'finish-great' : score.percent >= PASS ? 'finish-ok' : 'finish-bad')
  }, [fresh, score.percent])

  return (
    <PageLayout crumbs={[...runCrumbs(session.mode, session.label, session.examId), { label: 'Kết quả' }]}>
      <section aria-labelledby="result-title" className="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
        <div>
          <p className="text-sm font-medium text-ink-muted">
            {session.label === MODE_LABEL[session.mode] ? session.label : `${session.label} · ${MODE_LABEL[session.mode]}`}
            {reason === 'timeout' && ' · hết giờ, bài tự nộp'}
          </p>
          <h1 id="result-title" className="mt-1 mb-6 font-display text-3xl font-semibold md:text-4xl">
            {v.title}
          </h1>
          <div className="grid gap-6 md:grid-cols-[300px_minmax(0,1fr)] lg:grid-cols-1 xl:grid-cols-[300px_minmax(0,1fr)]">
            <ScoreScale
              value={score.percent}
              display={String(score.percent)}
              caption={rounds > 1 ? 'Điểm lần làm đầu' : 'Điểm bài làm'}
              marker={{ value: PASS, label: 'Đạt' }}
            />
            <dl className="grid grid-cols-2 content-start gap-3">
              <Stat label="Điểm hệ 10" value={formatScore10(score.score10)} />
              <Stat label="Câu đúng" value={`${score.correct}/${score.total}`} />
              <Stat label="Sai" value={String(score.wrong)} />
              <Stat label="Bỏ trống" value={String(score.blank)} />
              <div className="col-span-2">
                <Stat label="Thời gian" value={formatDuration(durationSec)} />
              </div>
            </dl>
          </div>
          <p className="mt-5 text-[15px] text-ink-muted">{v.text}</p>
          {unfinishedPart && (
            <p className="mt-3 rounded-md bg-warn-soft px-4 py-3 text-[15px]">
              Phần {session.part} chưa hoàn thành: còn câu chưa làm đúng. Làm lại phần này, câu sai sẽ quay lại cho tới khi đúng hết.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            {missed.length > 0 && !cleared && !unfinishedPart && (
              <Button variant="accent" size="lg" icon={<RotateCcw />} onClick={() => retryNow(missed.map((q) => q.id))}>
                Làm lại {missed.length} câu sai
              </Button>
            )}
            <Button variant={unfinishedPart || (cleared ? !nextPart : missed.length === 0) ? 'accent' : 'soft'} size="lg" icon={<RefreshCw />} onClick={onRestart}>
              {isMock ? 'Thi lại' : session.part ? 'Làm lại phần này' : 'Làm lại cả bài'}
            </Button>
            {nextPart && (
              <ButtonLink
                href={href('/quiz', { mode: session.mode, exam: session.examId, chapter: session.chapter, part: nextPart })}
                variant={cleared ? 'accent' : 'soft'}
                size="lg"
                trailing={<ArrowRight />}
              >
                {cleared ? 'Sang ' : ''}Phần {nextPart}/{partCount}
              </ButtonLink>
            )}
            {wrongTotal > 0 && (
              <ButtonLink href={href('/quiz', { mode: 'wrong' })} variant="ghost" size="lg">
                Ôn tất cả câu sai ({wrongTotal})
              </ButtonLink>
            )}
            <ButtonLink href={href('/')} variant="ghost" size="lg" icon={<Home />}>
              Tổng quan
            </ButtonLink>
          </div>
        </div>

        <div className="text-center">
          <div className="relative mx-auto w-full max-w-[300px] md:max-w-[460px]">
            <div aria-hidden="true" className="absolute inset-[12%] rounded-full bg-accent-soft opacity-70 blur-3xl" />
            <Island level={summary.level.level} levelName={summary.level.name} clusters={summary.completeChapters} className="relative" />
          </div>
          <div className="mt-3 flex flex-col items-center gap-2">
            <LevelChip level={summary.level.level} name={summary.level.name} />
            <p className="text-sm text-ink-muted">
              Điểm thành thạo {fmt(summary.score)}
              {delta !== null && delta !== 0 && ` (${delta > 0 ? '+' : ''}${fmt(delta)} so với lúc mở bài)`}
            </p>
          </div>
        </div>
      </section>

      {missed.length > 0 ? (
        <section aria-labelledby="review-title" className="mt-12">
          <h2 id="review-title" className="mb-4 font-display text-2xl font-semibold">
            {rounds > 1 ? `Xem lại ${missed.length} câu sai ở lần làm đầu` : `Xem lại ${missed.length} câu sai hoặc bỏ trống`}
          </h2>
          <ol className="space-y-3">
            {missed.map((q) => {
              const mine = answers[q.id]
              return (
                <li key={q.id}>
                  <Card className="space-y-3 p-5">
                    <p className="text-[17px] leading-relaxed font-medium">
                      <span className="mr-1 font-display text-ink-muted">Câu {questions.indexOf(q) + 1}.</span>
                      {q.question}
                    </p>
                    <UncertainNote question={q} revealNote />
                    <p className="flex items-start gap-2 text-[15px]">
                      <Check className="mt-1 size-4 shrink-0 text-good" aria-hidden="true" />
                      <span>
                        <span className="font-semibold text-good">Đáp án đúng: </span>
                        {optionText(q, q.answer)}
                      </span>
                    </p>
                    <p className="flex items-start gap-2 text-[15px]">
                      <X className="mt-1 size-4 shrink-0 text-bad" aria-hidden="true" />
                      <span>
                        <span className="font-semibold text-bad">{rounds > 1 ? 'Lần đầu bạn chọn: ' : 'Bạn chọn: '}</span>
                        {mine && mine.length ? optionText(q, mine) : 'Bỏ trống'}
                      </span>
                    </p>
                    <Explanation question={q} picked={mine} />
                    {hasSourceImage(q) && (
                      <Button variant="ghost" size="sm" icon={<ImageIcon />} onClick={() => setImageFor(q)}>
                        Ảnh gốc
                      </Button>
                    )}
                  </Card>
                </li>
              )
            })}
          </ol>
        </section>
      ) : (
        <p className="mt-10 rounded-md bg-good-soft px-4 py-3 font-medium text-good">
          <Check className="mr-1.5 inline size-4 align-[-2px]" aria-hidden="true" />
          Không sai câu nào trong bài này.
        </p>
      )}

      <SourceImageDialog question={imageFor} onClose={() => setImageFor(null)} showAnswer />
    </PageLayout>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-surface px-4 py-3">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="font-display text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
