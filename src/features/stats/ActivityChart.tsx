import { useState } from 'react'
import { niceTicks, type DayPoint } from './chartData'
import { ChartTooltip } from './ChartTooltip'

const W = 560
const H = 210
const M = { top: 12, right: 8, bottom: 26, left: 34 }
const PW = W - M.left - M.right
const PH = H - M.top - M.bottom

const dayLabel = (start: number) => {
  const d = new Date(start)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}
const weekday = (start: number) => new Date(start).toLocaleDateString('vi-VN', { weekday: 'short' })

/** Bar with 4px rounded top corners, anchored on the baseline. */
function columnPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h)
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`
}

/** Questions answered per day (finished runs), one column per day, today last. */
export function ActivityChart({ days }: { days: readonly DayPoint[] }) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(0, ...days.map((d) => d.answered))
  const ticks = niceTicks(max)
  const top = ticks[ticks.length - 1]
  const band = PW / days.length
  const barW = Math.min(24, band * 0.62)
  const y = (v: number) => M.top + PH - (PH * v) / top
  const total = days.reduce((s, d) => s + d.answered, 0)
  const correct = days.reduce((s, d) => s + d.correct, 0)
  const activeDays = days.filter((d) => d.answered > 0).length
  const hovered = active === null ? null : days[active]

  return (
    <div>
      <p className="mb-3 text-sm text-ink-muted">
        <span className="font-display text-2xl font-semibold text-ink tabular-nums">{total}</span> câu trong {days.length} ngày qua ·{' '}
        {activeDays} ngày có học{total > 0 && ` · đúng ${Math.round((correct / total) * 100)}%`}
      </p>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          role="img"
          aria-label={`Số câu đã làm mỗi ngày trong ${days.length} ngày qua: ${days.map((d) => `${dayLabel(d.start)} ${d.answered} câu`).join(', ')}.`}
          onMouseLeave={() => setActive(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className={t === 0 ? 'stroke-line-strong' : 'stroke-line'} strokeWidth={1} />
              <text x={M.left - 6} y={y(t) + 4} textAnchor="end" className="fill-ink-faint text-[11px] tabular-nums">
                {t}
              </text>
            </g>
          ))}
          {days.map((d, i) => {
            const cx = M.left + band * i + band / 2
            const h = (PH * d.answered) / top
            const isToday = i === days.length - 1
            return (
              <g key={d.key}>
                {d.answered > 0 && (
                  <path
                    d={columnPath(cx - barW / 2, y(d.answered), barW, h)}
                    className={active === null || active === i ? 'fill-chart-2' : 'fill-chart-2/45'}
                  />
                )}
                {/* every other day, counted back from today so its label never collides */}
                {(days.length - 1 - i) % 2 === 0 && (
                  <text x={cx} y={H - 8} textAnchor="middle" className="fill-ink-muted text-[11px] tabular-nums">
                    {isToday ? 'Hôm nay' : dayLabel(d.start)}
                  </text>
                )}
                {/* full-height hit area, wider than the bar */}
                <rect
                  x={M.left + band * i}
                  y={M.top}
                  width={band}
                  height={PH}
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`${weekday(d.start)} ${dayLabel(d.start)}: ${d.answered} câu, ${d.correct} đúng`}
                  className="outline-none focus-visible:stroke-focus"
                  strokeWidth={2}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                />
              </g>
            )
          })}
        </svg>
        {hovered && active !== null && (
          <ChartTooltip x={((M.left + band * active + band / 2) / W) * 100} y={(y(hovered.answered) / H) * 100}>
            <p className="font-medium capitalize">
              {weekday(hovered.start)}, {dayLabel(hovered.start)}
            </p>
            <p className="mt-1 tabular-nums">
              {hovered.answered} câu · {hovered.correct} đúng
            </p>
            <p className="text-ink-muted tabular-nums">{hovered.runs} bài đã kết thúc</p>
          </ChartTooltip>
        )}
      </div>
      {total === 0 && <p className="mt-2 text-sm text-ink-muted">Chưa có bài nào kết thúc trong {days.length} ngày qua.</p>}
    </div>
  )
}
