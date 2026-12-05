import { ArrowRight, CircleCheck, FileQuestion, RotateCcw, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { QUESTION_BY_ID } from '../../data/catalog'
import type { Question } from '../../data/types'
import { Button, ButtonLink } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { href } from '../../lib/router'
import { getProgress, type SavedSession } from '../progress/progressStore'
import { QuizRunner } from './QuizRunner'
import { ResultView } from './ResultView'
import { roundOf, scoredRun } from './rounds'
import { buildResult, type FinishReason, type QuizResult } from './runner'
import { createSession, planStart, type QuizConfig } from './session'

type Phase =
  | { kind: 'invalid' }
  | { kind: 'empty'; config: QuizConfig }
  | { kind: 'prompt'; config: QuizConfig; saved: SavedSession }
  | { kind: 'playing'; config: QuizConfig; session: SavedSession }
  | { kind: 'result'; config: QuizConfig; result: QuizResult; masteryBefore: number | null; fresh: boolean }

/** Rebuilds the result of a finished run that is still stored (the result page was reloaded). */
function storedResult(session: SavedSession): QuizResult {
  const questions = scoredRun(session).ids.map((id) => QUESTION_BY_ID.get(id)).filter((q): q is Question => Boolean(q))
  const record = getProgress().sessions.find((s) => s.id === `${session.key}-${session.startedAt}`)
  const finishedAt = record?.finishedAt ?? session.startedAt
  const reason: FinishReason = session.deadline !== undefined && finishedAt >= session.deadline ? 'timeout' : 'done'
  const result = buildResult(session, questions, finishedAt, reason)
  return record ? { ...result, durationSec: record.durationSec } : result
}

function initialPhase(params: URLSearchParams): Phase {
  // the runner persists the session in an effect: never write to the store during render
  const plan = planStart(params, getProgress())
  switch (plan.kind) {
    case 'invalid':
      return plan
    case 'empty':
      return { kind: 'empty', config: plan.config }
    case 'prompt':
      return { kind: 'prompt', config: plan.config, saved: plan.saved }
    case 'play':
      return { kind: 'playing', config: plan.config, session: plan.session }
    case 'result':
      return { kind: 'result', config: plan.config, result: storedResult(plan.session), masteryBefore: null, fresh: false }
  }
}

/** Marks the URL so a reload resumes the run (`resume=1`) or shows its result again (`result=1`). */
function markUrl(flag: 'resume' | 'result'): string {
  const query = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  query.delete('resume')
  query.delete('result')
  query.set(flag, '1')
  const qs = query.toString()
  window.history.replaceState(window.history.state, '', `#/quiz?${qs}`)
  return qs
}

export function QuizPage({ params }: { params: URLSearchParams }) {
  const paramsKey = params.toString()
  const [phase, setPhase] = useState<Phase>(() => initialPhase(params))
  /** the query this page wrote itself; seeing it come back is not a new navigation */
  const ownQuery = useRef<string | null>(null)

  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    if (paramsKey === ownQuery.current) return
    setPhase(initialPhase(new URLSearchParams(paramsKey)))
  }, [paramsKey])

  const flag = phase.kind === 'playing' ? 'resume' : phase.kind === 'result' ? 'result' : null
  useEffect(() => {
    if (flag) ownQuery.current = markUrl(flag)
  }, [flag])

  const startFresh = (config: QuizConfig) => {
    const fresh = createSession(config, getProgress())
    setPhase(fresh ? { kind: 'playing', config, session: fresh } : { kind: 'empty', config })
  }

  switch (phase.kind) {
    case 'invalid':
      return <Notice icon={FileQuestion} title="Không tìm thấy chế độ ôn" text="Đường dẫn không hợp lệ. Quay về tổng quan để chọn lại." />
    case 'empty':
      if (phase.config.mode === 'wrong') {
        return <Notice icon={CircleCheck} title="Chưa có câu sai nào" text="Khi bạn trả lời sai, câu đó sẽ được gom vào đây để ôn lại." />
      }
      if (phase.config.mode === 'retry') {
        return <Notice icon={CircleCheck} title="Không còn câu nào để làm lại" text="Bài vừa rồi không có câu sai, hoặc danh sách đã được làm xong." />
      }
      return <Notice icon={FileQuestion} title="Không có câu hỏi" text="Bộ lọc hiện tại không có câu nào. Thử chọn chương khác." />
    case 'prompt': {
      const { saved, config } = phase
      const answered = Object.keys(saved.answers).length
      return (
        <CenteredCard icon={RotateCcw} title="Tiếp tục bài đang làm?" eyebrow={saved.label}>
          <p className="text-ink-muted">
            {roundOf(saved) > 1 ? `Đang ở vòng ${roundOf(saved)} (làm lại câu chưa đúng): ` : 'Bạn '}đã làm {answered}/{saved.questionIds.length} câu, dừng ở câu{' '}
            {saved.index + 1}.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Button variant="accent" trailing={<ArrowRight />} onClick={() => setPhase({ kind: 'playing', config, session: saved })} autoFocus>
              Tiếp tục
            </Button>
            <Button variant="outline" onClick={() => startFresh(config)}>
              Làm lại từ đầu
            </Button>
          </div>
        </CenteredCard>
      )
    }
    case 'playing':
      return (
        <QuizRunner
          key={`${phase.session.key}-${phase.session.startedAt}`}
          initial={phase.session}
          onFinish={(result, masteryBefore) => setPhase({ kind: 'result', config: phase.config, result, masteryBefore, fresh: true })}
        />
      )
    case 'result':
      return (
        <ResultView
          key={`${phase.result.session.key}-${phase.result.session.startedAt}`}
          result={phase.result}
          masteryBefore={phase.masteryBefore}
          fresh={phase.fresh}
          onRestart={() => startFresh(phase.config)}
        />
      )
  }
}

function CenteredCard({ icon: Icon, title, eyebrow, children }: { icon: LucideIcon; title: string; eyebrow?: string; children: ReactNode }) {
  return (
    <div className="mx-auto grid min-h-[70dvh] max-w-lg place-items-center px-4 py-10">
      <Card className="w-full p-8 text-center">
        <span aria-hidden="true" className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-accent-gradient text-accent-on">
          <Icon className="size-6" />
        </span>
        {eyebrow && <p className="text-sm font-medium text-ink-muted">{eyebrow}</p>}
        <h1 className="mb-2 font-display text-2xl font-semibold">{title}</h1>
        {children}
      </Card>
    </div>
  )
}

function Notice({ icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <CenteredCard icon={icon} title={title}>
      <p className="text-ink-muted">{text}</p>
      <ButtonLink href={href('/')} variant="accent" className="mt-6">
        Về tổng quan
      </ButtonLink>
    </CenteredCard>
  )
}
