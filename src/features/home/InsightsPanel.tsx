import { BookCheck, CircleCheck, Flame, Layers, RotateCcw, Target, Trophy, type LucideIcon } from 'lucide-react'
import { CHAPTER_BY_ID, QUESTION_BY_ID } from '../../data/catalog'
import { Button } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { RingBadge } from '../../design/components/RingBadge'
import { SectionHeading } from '../../design/components/SectionHeading'
import { href, navigate } from '../../lib/router'
import type { Badge, BadgeId, FrequentMistake, WeakChapter } from '../progress/achievements'
import { formatScore10 } from '../progress/coverage'
import { CHAPTER_COMPLETE } from '../progress/mastery'
import { dropSession, setRetry, useProgress } from '../progress/progressStore'

const BADGE_ICON: Record<BadgeId, LucideIcon> = {
  'half-bank': Layers,
  'full-bank': BookCheck,
  'own-exam': Target,
  'mock-8': Trophy,
  'clean-wrong': CircleCheck,
  'streak-3': Flame,
}

const fmt = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })

function badgeDetail(b: Badge, wrongCount: number): string {
  if (b.achieved) return 'Đã đạt'
  switch (b.id) {
    case 'mock-8':
      return b.current > 0 ? `Cao nhất ${formatScore10(b.current)}` : 'Chưa thi thử'
    case 'clean-wrong':
      return wrongCount > 0 ? `Còn ${wrongCount} câu sai` : 'Chưa có câu sai'
    case 'streak-3':
      return `${b.current}/${b.target} ngày`
    default:
      return `${b.current}/${b.target} câu`
  }
}

/** Practise exactly these questions now, in this order. */
function retryNow(ids: string[]): void {
  setRetry(ids)
  dropSession('retry') // a half-done older retry run would otherwise be offered back
  navigate('/quiz', { mode: 'retry' })
}

function excerpt(text: string, max = 90): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

interface InsightsPanelProps {
  badges: Badge[]
  weak: WeakChapter[]
  mistakes: FrequentMistake[]
}

/** Right panel: "Thành tích" (badges) and "Cần cải thiện" (weak chapters, often-missed questions). */
export function InsightsPanel({ badges, weak, mistakes }: InsightsPanelProps) {
  const wrongCount = useProgress((p) => p.wrong.length)
  const earned = badges.filter((b) => b.achieved).length

  return (
    <Card className="space-y-8 p-5 sm:p-6">
      <section aria-labelledby="badges-title">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <SectionHeading id="badges-title" tone="good">
            Thành tích
          </SectionHeading>
          <span className="text-sm font-medium text-ink-muted tabular-nums">
            {earned}/{badges.length} đạt
          </span>
        </div>
        <ul className="grid grid-cols-3 gap-x-2 gap-y-3">
          {badges.map((b) => {
            const Icon = BADGE_ICON[b.id]
            return (
              <li key={b.id}>
                <RingBadge
                  tone={b.achieved ? 'lit' : 'dim'}
                  label={b.title}
                  detail={badgeDetail(b, wrongCount)}
                  description={`${b.title}: ${b.rule}. ${b.achieved ? 'Đã đạt.' : `Chưa đạt, ${badgeDetail(b, wrongCount).toLowerCase()}.`}`}
                >
                  <Icon strokeWidth={1.8} />
                </RingBadge>
              </li>
            )
          })}
        </ul>
      </section>

      <section aria-labelledby="improve-title">
        <SectionHeading id="improve-title" tone="bad" className="mb-4">
          Cần cải thiện
        </SectionHeading>

        {weak.length === 0 && mistakes.length === 0 && (
          <p className="rounded-md bg-surface-soft px-4 py-3 text-sm text-ink-muted">
            Chưa có gì để nhắc. Mục này hiện chương đã làm nhưng dưới {CHAPTER_COMPLETE} điểm, và câu sai từ 2 lần trở lên.
          </p>
        )}

        {weak.length > 0 && (
          <ul className="mb-5 grid grid-cols-3 gap-x-2 gap-y-3">
            {weak.map((w) => {
              const roman = CHAPTER_BY_ID.get(w.chapter)?.roman ?? String(w.chapter)
              return (
                <li key={w.chapter}>
                  <RingBadge
                    tone="warn"
                    label={`Chương ${roman}`}
                    detail={`${fmt(w.score)}/100 điểm`}
                    description={`Chương ${roman} mới đạt ${fmt(w.score)} điểm, dưới mốc hoàn thành ${CHAPTER_COMPLETE}. Ôn chương này.`}
                    href={href('/quiz', { mode: 'chapter', chapter: w.chapter })}
                  >
                    {roman}
                  </RingBadge>
                </li>
              )
            })}
          </ul>
        )}

        {mistakes.length > 0 && (
          <>
            <h3 className="mb-2 text-sm font-semibold text-ink-muted">Câu hay sai</h3>
            <ul className="divide-y divide-line">
              {mistakes.map((m) => {
                const q = QUESTION_BY_ID.get(m.id)
                return (
                  <li key={m.id} className="flex items-start gap-3 py-2.5">
                    <span className="mt-0.5 shrink-0 rounded-sm bg-bad-soft px-1.5 py-0.5 text-xs font-semibold text-bad tabular-nums">
                      Sai {m.misses}/{m.attempts}
                    </span>
                    <p className="min-w-0 flex-1 text-sm leading-snug">{excerpt(q?.question ?? m.id)}</p>
                    <button
                      type="button"
                      onClick={() => retryNow([m.id])}
                      aria-label={`Làm lại câu: ${excerpt(q?.question ?? m.id, 60)}`}
                      className="shrink-0 rounded-sm px-1.5 py-0.5 text-sm font-medium text-accent-ink hover:underline"
                    >
                      Làm lại
                    </button>
                  </li>
                )
              })}
            </ul>
            {mistakes.length > 1 && (
              <Button variant="soft" size="sm" className="mt-3 w-full" icon={<RotateCcw />} onClick={() => retryNow(mistakes.map((m) => m.id))}>
                Làm lại {mistakes.length} câu này
              </Button>
            )}
          </>
        )}
      </section>
    </Card>
  )
}
