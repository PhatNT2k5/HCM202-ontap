import type { ChapterPoint } from './chartData'
import { LegendItem } from './ChartTooltip'

const SEGMENTS = [
  { key: 'correct', label: 'Đúng', className: 'bg-good' },
  { key: 'wrong', label: 'Sai', className: 'bg-bad' },
  { key: 'blank', label: 'Chưa làm', className: 'bg-surface-sunk' },
] as const

/** One 100% bar per chapter: right, wrong (latest answer) and not yet answered. */
export function ChapterBreakdown({ points }: { points: readonly ChapterPoint[] }) {
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
        {SEGMENTS.map((s) => (
          <LegendItem key={s.key} swatch={`size-3 rounded-[3px] ${s.className} ${s.key === 'blank' ? 'ring-1 ring-line-strong ring-inset' : ''}`}>
            {s.label}
          </LegendItem>
        ))}
      </div>
      <ul className="space-y-3">
        {points.map((p) => (
          <li key={p.chapter} className="grid items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)_96px]">
            <span className="truncate text-sm" title={p.title}>
              <b className="font-display">Ch. {p.roman}</b> <span className="text-ink-muted">{p.title}</span>
            </span>
            <span
              role="img"
              aria-label={`Chương ${p.roman}: ${p.correct} đúng, ${p.wrong} sai, ${p.blank} chưa làm trên ${p.total} câu`}
              className="flex h-3.5 gap-[2px] overflow-hidden rounded-[4px]"
            >
              {SEGMENTS.map((s) => {
                const v = p[s.key]
                if (v <= 0) return null
                return (
                  <span
                    key={s.key}
                    title={`${s.label}: ${v} câu`}
                    className={`${s.className} h-full first:rounded-l-[4px] last:rounded-r-[4px]`}
                    style={{ flexGrow: v, flexBasis: 0 }}
                  />
                )
              })}
            </span>
            <span className="text-sm text-ink-muted tabular-nums sm:text-right">
              <span className="text-good">{p.correct}</span> / <span className="text-bad">{p.wrong}</span> / {p.total}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink-muted">Số bên phải: đúng / sai / tổng câu của chương, theo lần trả lời gần nhất.</p>
    </div>
  )
}
