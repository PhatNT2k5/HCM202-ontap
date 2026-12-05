import { BookOpen, FileText, Info } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { PageLayout, PageTitle } from '../../app/PageLayout'
import { EXAMS, QUESTIONS } from '../../data/catalog'
import { ButtonLink } from '../../design/components/Button'
import { LevelChip } from '../../design/components/LevelChip'
import { ProgressBar } from '../../design/components/ProgressBar'
import { ScoreScale } from '../../design/components/ScoreScale'
import { href } from '../../lib/router'
import { IslandStill } from '../island/IslandStill'
import { coverage } from '../progress/coverage'
import { useProgress } from '../progress/progressStore'
import { useInsights, useMastery } from '../progress/useMastery'
import { InsightsPanel } from './InsightsPanel'
import { MasteryDialog } from './MasteryDialog'

const TARGET = 80
const FE_IDS = QUESTIONS.map((q) => q.id)

const fmt = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })

function QuickStats() {
  const stats = useProgress((p) => p.stats)
  const wrong = useProgress((p) => p.wrong.length)
  const all = coverage(FE_IDS, stats)
  const rate = all.done ? Math.round((all.correct / all.done) * 100) : null
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-[1.6fr_1fr_1fr]">
      <div className="col-span-2 rounded-md bg-surface px-4 py-3 sm:col-span-1">
        <dt className="text-sm text-ink-muted">Đã làm</dt>
        <dd className="mt-0.5 mb-2 font-display text-2xl font-semibold tabular-nums">
          {all.done}
          <span className="text-base font-medium text-ink-muted">/{all.total} câu</span>
        </dd>
        <ProgressBar value={all.done} max={all.total} label="Độ phủ ngân hàng câu FE" />
      </div>
      <div className="rounded-md bg-surface px-4 py-3">
        <dt className="text-sm text-ink-muted">Trả lời đúng</dt>
        <dd className="mt-0.5 font-display text-2xl font-semibold tabular-nums">{rate === null ? '–' : `${rate}%`}</dd>
        <dd className="text-xs text-ink-muted">theo lần gần nhất</dd>
      </div>
      <div className="rounded-md bg-surface px-4 py-3">
        <dt className="text-sm text-ink-muted">Câu sai chờ ôn</dt>
        <dd className="mt-0.5 font-display text-2xl font-semibold tabular-nums">{wrong}</dd>
        {wrong > 0 && (
          <dd>
            <a href={href('/quiz', { mode: 'wrong' })} className="text-sm font-medium text-accent-ink hover:underline">
              Ôn ngay
            </a>
          </dd>
        )}
      </div>
    </dl>
  )
}

export function HomePage() {
  const summary = useMastery()
  const insights = useInsights()
  const [rulesOpen, setRulesOpen] = useState(false)
  const { level } = summary

  return (
    <PageLayout
      crumbs={[{ label: 'HCM202', href: href('/') }, { label: 'Tổng quan' }]}
      aside={<InsightsPanel badges={insights.badges} weak={insights.weak} mistakes={insights.mistakes} />}
      asideLabel="Thành tích và điểm cần cải thiện"
    >
      <PageTitle
        extra={<LevelChip level={level.level} name={level.name} />}
        lead={`${QUESTIONS.length} câu trắc nghiệm từ ${EXAMS.length} đề FE (SP24 → FA26), đã gộp câu trùng. Làm đúng nhiều, đảo càng xanh.`}
      >
        Ôn thi Tư tưởng Hồ Chí Minh
      </PageTitle>

      <section aria-label="Điểm thành thạo và hòn đảo" className="grid items-center gap-4 md:grid-cols-[300px_minmax(0,1fr)] lg:gap-8">
        <div>
          <ScoreScale value={summary.score} display={fmt(summary.score)} caption="Điểm thành thạo" marker={{ value: TARGET, label: 'Mục tiêu' }} />
          <p className="mt-3 text-sm text-ink-muted md:pl-20">
            {summary.toNextLevel === null
              ? 'Đảo đã đạt cấp cao nhất.'
              : `Còn ${fmt(summary.toNextLevel)} điểm để lên cấp ${level.level + 1}.`}{' '}
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="inline-flex items-center gap-1 font-medium text-accent-ink hover:underline"
            >
              <Info className="size-4" aria-hidden="true" />
              Cách tính điểm
            </button>
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-[320px] md:max-w-[560px]">
          <div aria-hidden="true" className="absolute inset-[12%] rounded-full bg-accent-soft opacity-70 blur-3xl" />
          <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} className="relative">
            <IslandStill level={level.level} clusters={summary.completeChapters} className="h-auto w-full" />
          </motion.div>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink href={href('/exams')} variant="accent" size="lg" icon={<FileText />}>
          Ôn theo đề
        </ButtonLink>
        <ButtonLink href={href('/chapters')} variant="soft" size="lg" icon={<BookOpen />}>
          Ôn theo chương
        </ButtonLink>
      </div>

      <div className="mt-8">
        <QuickStats />
      </div>

      <MasteryDialog open={rulesOpen} onClose={() => setRulesOpen(false)} summary={summary} badges={insights.badges} />
    </PageLayout>
  )
}
