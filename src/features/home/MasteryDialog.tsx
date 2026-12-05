import { Check } from 'lucide-react'
import { CHAPTER_BY_ID } from '../../data/catalog'
import { Dialog } from '../../design/components/Dialog'
import type { Badge } from '../progress/achievements'
import { LEVELS, MASTERY_RULES, type MasterySummary } from '../progress/mastery'

const fmt = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })

/** "Cách tính điểm": the formulas exactly as the code applies them, plus this learner's numbers. */
export function MasteryDialog({
  open,
  onClose,
  summary,
  badges,
}: {
  open: boolean
  onClose: () => void
  summary: MasterySummary
  badges: Badge[]
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Cách tính điểm" placement="sheet" className="w-[min(680px,calc(100vw-2rem))]">
      <div className="space-y-6 text-[15px]">
        <section>
          <h3 className="mb-2 font-semibold">Điểm thành thạo</h3>
          <ul className="list-disc space-y-1.5 pl-5 text-ink-muted">
            <li>{MASTERY_RULES.question}</li>
            <li>{MASTERY_RULES.overall}</li>
            <li>{MASTERY_RULES.chapter}</li>
            <li>{MASTERY_RULES.level}</li>
          </ul>
          <p className="mt-3">
            Hiện tại: <b>{fmt(summary.score)}</b> điểm, đã làm {summary.done}/{summary.total} câu FE. Câu của thầy có tiến độ riêng, không
            tính vào điểm này.
          </p>
        </section>

        <section>
          <h3 className="mb-2 font-semibold">Cấp đảo</h3>
          <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-5">
            {LEVELS.map((l) => (
              <li
                key={l.level}
                aria-current={l.level === summary.level.level ? 'step' : undefined}
                className="rounded-md border border-line px-3 py-2 text-sm aria-[current=step]:border-ink aria-[current=step]:bg-surface-soft"
              >
                <span className="block font-display font-semibold">Cấp {l.level}</span>
                <span className="block text-ink-muted">{l.name}</span>
                <span className="block text-xs text-ink-muted">từ {l.min} điểm</span>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h3 className="mb-2 font-semibold">Từng chương</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-ink-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Chương
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Đã làm
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Điểm
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Trạng thái
                  </th>
                </tr>
              </thead>
              <tbody>
                {summary.chapters.map((c) => (
                  <tr key={c.chapter} className="border-b border-line last:border-0">
                    <th scope="row" className="py-2 pr-3 font-medium">
                      {CHAPTER_BY_ID.get(c.chapter)?.roman ?? c.chapter}
                    </th>
                    <td className="py-2 pr-3 tabular-nums">
                      {c.done}/{c.total}
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{fmt(c.score)}</td>
                    <td className="py-2">
                      {c.complete ? (
                        <span className="inline-flex items-center gap-1 font-medium text-good">
                          <Check className="size-4" aria-hidden="true" /> Hoàn thành
                        </span>
                      ) : (
                        <span className="text-ink-muted">Chưa đạt 70</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h3 className="mb-2 font-semibold">Thành tích</h3>
          <ul className="space-y-1.5">
            {badges.map((b) => (
              <li key={b.id} className="flex gap-2">
                <span className="w-5 shrink-0 pt-0.5" aria-hidden="true">
                  {b.achieved && <Check className="size-4 text-good" />}
                </span>
                <span>
                  <b className="font-semibold">{b.title}</b>
                  <span className="text-ink-muted">: {b.rule}.</span>
                  <span className="sr-only">{b.achieved ? ' Đã đạt.' : ' Chưa đạt.'}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Dialog>
  )
}
