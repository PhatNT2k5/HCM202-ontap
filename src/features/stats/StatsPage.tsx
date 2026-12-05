import { CalendarDays, ChartColumn, ChartNoAxesCombined, History, Radar, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { PageLayout, PageTitle } from '../../app/PageLayout'
import { CHAPTERS, EXAMS, QUESTIONS, questionsOfChapter } from '../../data/catalog'
import { Button, ButtonLink } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { Dialog } from '../../design/components/Dialog'
import { ProgressBar } from '../../design/components/ProgressBar'
import { SectionHeading } from '../../design/components/SectionHeading'
import { href } from '../../lib/router'
import { coverage, formatScore10 } from '../progress/coverage'
import { resetProgress, useProgress, type SessionRecord } from '../progress/progressStore'
import { useMastery } from '../progress/useMastery'
import { OfflineCard } from '../pwa/OfflineCard'
import { CHAPTER_COMPLETE } from '../progress/mastery'
import { MODE_LABEL } from '../quiz/links'
import { ActivityChart } from './ActivityChart'
import { ChapterBreakdown } from './ChapterBreakdown'
import { chapterPoints, dailyActivity } from './chartData'
import { RadarChart } from './RadarChart'

const FE_IDS = QUESTIONS.map((q) => q.id)
const chapterIds = (chapter: number) => questionsOfChapter(chapter).map((q) => q.id)
const fmt = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–')

function bestMock(sessions: readonly SessionRecord[], examId?: string): SessionRecord | undefined {
  return sessions
    .filter((s) => s.mode === 'mock' && s.total > 0 && (examId === undefined || s.examId === examId))
    .sort((a, b) => b.correct / b.total - a.correct / a.total)[0]
}

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <Card className="p-4">
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="mt-0.5 font-display text-3xl font-semibold tabular-nums">{value}</p>
      {note && <div className="mt-1 text-sm text-ink-muted">{note}</div>}
    </Card>
  )
}

const TH = 'px-3 py-2.5 text-left font-medium text-ink-muted'
const TD = 'px-3 py-2.5'

export function StatsPage() {
  const progress = useProgress()
  const summary = useMastery()
  const [confirmReset, setConfirmReset] = useState(false)
  const all = coverage(FE_IDS, progress.stats)
  const best = bestMock(progress.sessions)
  const empty = all.done === 0 && progress.sessions.length === 0
  const points = chapterPoints(CHAPTERS, summary.chapters, chapterIds, progress.stats)
  const [now] = useState(Date.now)
  const days = dailyActivity(progress.sessions, now, 14)

  return (
    <PageLayout
      crumbs={[{ label: 'HCM202', href: href('/') }, { label: 'Thống kê' }]}
      toolbar={
        !empty && (
          <Button variant="ghost" size="sm" icon={<Trash2 />} onClick={() => setConfirmReset(true)}>
            Xóa dữ liệu
          </Button>
        )
      }
    >
      <PageTitle lead="Tiến độ chỉ lưu trên trình duyệt này.">Tiến độ của bạn</PageTitle>

      {empty ? (
        <Card className="mb-6 p-8 text-center">
          <h2 className="font-display text-xl font-semibold">Chưa có dữ liệu</h2>
          <p className="mt-1 text-ink-muted">Làm câu đầu tiên để thấy tiến độ theo từng đề và từng chương ở đây.</p>
          <ButtonLink href={href('/exams')} variant="accent" className="mt-5">
            Chọn đề để bắt đầu
          </ButtonLink>
        </Card>
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat
            label="Đã làm"
            value={
              <>
                {all.done}
                <span className="text-base font-medium text-ink-muted">/{all.total}</span>
              </>
            }
            note={<ProgressBar value={all.done} max={all.total} label="Độ phủ ngân hàng câu FE" className="mt-2" />}
          />
          <Stat label="Tỉ lệ đúng" value={pct(all.correct, all.done)} note="theo lần trả lời gần nhất" />
          <Stat
            label="Câu sai chờ ôn"
            value={progress.wrong.length}
            note={
              progress.wrong.length > 0 && (
                <a href={href('/quiz', { mode: 'wrong' })} className="font-medium text-accent-ink hover:underline">
                  Ôn ngay
                </a>
              )
            }
          />
          <Stat
            label="Thi thử tốt nhất"
            value={best ? formatScore10(Math.round((best.correct / best.total) * 100) / 10) : '–'}
            note={best ? `${best.correct}/${best.total} câu, ${best.label}` : 'Chưa thi thử'}
          />
        </div>
      )}

      {!empty && (
        <>
          <div className="mb-6 grid gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
            <Card className="p-5 sm:p-6">
              <SectionHeading tone="plain" icon={<Radar />} className="mb-3">
                Bức tranh theo chương
              </SectionHeading>
              <RadarChart points={points} completeAt={CHAPTER_COMPLETE} />
            </Card>
            <div className="grid content-start gap-6">
              <Card className="p-5 sm:p-6">
                <SectionHeading tone="plain" icon={<CalendarDays />} className="mb-3">
                  Số câu mỗi ngày
                </SectionHeading>
                <ActivityChart days={days} />
              </Card>
              <Card className="p-5 sm:p-6">
                <SectionHeading tone="plain" icon={<ChartNoAxesCombined />} className="mb-3">
                  Đúng, sai, chưa làm theo chương
                </SectionHeading>
                <ChapterBreakdown points={points} />
              </Card>
            </div>
          </div>
        </>
      )}

      <OfflineCard />

      {!empty && (
        <>
          <Card className="mt-6 p-5 sm:p-6">
            <SectionHeading tone="plain" icon={<ChartColumn />} className="mb-3">
              Theo từng đề
            </SectionHeading>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-[15px]">
                <thead className="border-b border-line text-sm">
                  <tr>
                    <th scope="col" className={TH}>
                      Đề
                    </th>
                    <th scope="col" className={TH}>
                      Đã làm
                    </th>
                    <th scope="col" className={TH} title="Số câu đúng (lần trả lời gần nhất) trên số câu đã làm">
                      Đúng / đã làm
                    </th>
                    <th scope="col" className={`${TH} w-1/4`}>
                      Tiến độ
                    </th>
                    <th scope="col" className={TH}>
                      Thi thử tốt nhất
                    </th>
                    <th scope="col" className={TH}>
                      <span className="sr-only">Hành động</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {EXAMS.map((exam) => {
                    const c = coverage(exam.questionIds, progress.stats)
                    const mock = bestMock(progress.sessions, exam.id)
                    return (
                      <tr key={exam.id}>
                        <th scope="row" className={`${TD} text-left font-display font-semibold`}>
                          {exam.code}
                        </th>
                        <td className={`${TD} tabular-nums`}>
                          {c.done}/{c.total}
                        </td>
                        <td className={`${TD} tabular-nums`}>{c.done ? `${c.correct}/${c.done}` : '–'}</td>
                        <td className={TD}>
                          <ProgressBar value={c.done} max={c.total} label={`Tiến độ ${exam.code}`} />
                        </td>
                        <td className={`${TD} tabular-nums`}>{mock ? `${mock.correct}/${mock.total}` : '–'}</td>
                        <td className={`${TD} text-right`}>
                          <ButtonLink href={href('/quiz', { mode: 'exam', exam: exam.id })} variant="soft" size="sm" aria-label={`Ôn đề ${exam.code}`}>
                            Ôn
                          </ButtonLink>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="mt-6 p-5 sm:p-6">
            <SectionHeading tone="plain" icon={<ChartColumn />} className="mb-3">
              Theo chương
            </SectionHeading>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-[15px]">
                <thead className="border-b border-line text-sm">
                  <tr>
                    <th scope="col" className={TH}>
                      Chương
                    </th>
                    <th scope="col" className={TH}>
                      Đã làm
                    </th>
                    <th scope="col" className={TH}>
                      Đúng / đã làm
                    </th>
                    <th scope="col" className={TH}>
                      Điểm thành thạo
                    </th>
                    <th scope="col" className={`${TH} w-1/4`}>
                      Tiến độ
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {CHAPTERS.map((ch) => {
                    const m = summary.chapters.find((c) => c.chapter === ch.id)
                    const c = coverage(
                      QUESTIONS.filter((q) => q.chapter === ch.id).map((q) => q.id),
                      progress.stats,
                    )
                    return (
                      <tr key={ch.id}>
                        <th scope="row" className={`${TD} text-left font-normal`}>
                          <b className="font-display">{ch.roman}</b> <span className="text-ink-muted">{ch.title}</span>
                        </th>
                        <td className={`${TD} tabular-nums`}>
                          {c.done}/{c.total}
                        </td>
                        <td className={`${TD} tabular-nums`}>{c.done ? `${c.correct}/${c.done}` : '–'}</td>
                        <td className={`${TD} tabular-nums`}>{fmt(m?.score ?? 0)}</td>
                        <td className={TD}>
                          <ProgressBar value={c.done} max={c.total} label={`Tiến độ chương ${ch.roman}`} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {progress.sessions.length > 0 && (
            <Card className="mt-6 p-5 sm:p-6">
              <SectionHeading tone="plain" icon={<History />} className="mb-3">
                Lịch sử làm bài
              </SectionHeading>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-[15px]">
                  <thead className="border-b border-line text-sm">
                    <tr>
                      <th scope="col" className={TH}>
                        Thời điểm
                      </th>
                      <th scope="col" className={TH}>
                        Chế độ
                      </th>
                      <th scope="col" className={TH}>
                        Bài
                      </th>
                      <th scope="col" className={TH}>
                        Điểm
                      </th>
                      <th scope="col" className={TH}>
                        Thời gian
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {progress.sessions.slice(0, 25).map((s) => (
                      <tr key={s.id + s.finishedAt}>
                        <td className={`${TD} whitespace-nowrap`}>{new Date(s.finishedAt).toLocaleString('vi-VN')}</td>
                        <td className={TD}>{MODE_LABEL[s.mode]}</td>
                        <td className={TD}>{s.label}</td>
                        <td className={`${TD} tabular-nums`}>
                          {s.correct}/{s.total}
                        </td>
                        <td className={`${TD} tabular-nums`}>{Math.round(s.durationSec / 60)}′</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      <Dialog open={confirmReset} onClose={() => setConfirmReset(false)} title="Xóa toàn bộ dữ liệu?">
        <p className="text-[15px]">Tiến độ, câu sai, điểm và bài đang làm dở trên trình duyệt này sẽ bị xóa và không khôi phục được.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirmReset(false)} autoFocus>
            Hủy
          </Button>
          <Button
            variant="solid"
            icon={<Trash2 />}
            onClick={() => {
              resetProgress()
              setConfirmReset(false)
            }}
          >
            Xóa hết
          </Button>
        </div>
      </Dialog>
    </PageLayout>
  )
}
