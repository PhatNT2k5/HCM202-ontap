import { useState } from 'react'
import type { ChapterPoint } from './chartData'
import { ChartTooltip, LegendItem } from './ChartTooltip'

const SIZE = 380
const C = SIZE / 2
const R = 128
const RINGS = [25, 50, 75, 100]
const fmt = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })

function point(i: number, n: number, value: number, radius = R): [number, number] {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
  const r = (radius * Math.max(0, Math.min(100, value))) / 100
  return [C + Math.cos(a) * r, C + Math.sin(a) * r]
}

const polygon = (values: readonly number[]) => values.map((v, i) => point(i, values.length, v).join(',')).join(' ')

/** One spoke per chapter: mastery score and coverage (both 0–100), with the "complete" mark as a dashed ring. */
export function RadarChart({ points, completeAt }: { points: readonly ChapterPoint[]; completeAt: number }) {
  const [active, setActive] = useState<number | null>(null)
  const n = points.length
  const hovered = active === null ? null : points[active]
  const tip = active === null ? null : point(active, n, points[active].mastery)

  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
        <LegendItem swatch="size-3 rounded-[3px] bg-chart-1">Điểm thành thạo</LegendItem>
        <LegendItem swatch="size-3 rounded-[3px] bg-chart-2">Độ phủ (% câu đã làm)</LegendItem>
        <LegendItem swatch="w-4 border-t-2 border-dashed border-ink-muted">Mốc hoàn thành {completeAt}</LegendItem>
      </div>
      <div className="relative mx-auto max-w-[480px]">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="w-full overflow-visible"
          role="img"
          aria-label={`Biểu đồ radar theo chương. ${points.map((p) => `Chương ${p.roman}: ${fmt(p.mastery)} điểm, đã làm ${fmt(p.covered)}%`).join('; ')}.`}
          onMouseLeave={() => setActive(null)}
        >
          {/* recessive grid: rings every 25 and one spoke per chapter */}
          {RINGS.map((v) => (
            <polygon key={v} points={polygon(points.map(() => v))} fill="none" className="stroke-line" strokeWidth={1} />
          ))}
          {points.map((_, i) => {
            const [x, y] = point(i, n, 100)
            return <line key={i} x1={C} y1={C} x2={x} y2={y} className="stroke-line" strokeWidth={1} />
          })}
          <polygon points={polygon(points.map(() => completeAt))} fill="none" className="stroke-ink-muted" strokeWidth={1.5} strokeDasharray="5 4" />
          {RINGS.map((v) => (
            <text key={v} x={C + 4} y={C - (R * v) / 100 - 3} className="fill-ink-faint text-[10px] tabular-nums">
              {v}
            </text>
          ))}

          <polygon points={polygon(points.map((p) => p.covered))} className="fill-chart-2/12 stroke-chart-2" strokeWidth={2} strokeLinejoin="round" />
          <polygon points={polygon(points.map((p) => p.mastery))} className="fill-chart-1/25 stroke-chart-1" strokeWidth={2} strokeLinejoin="round" />

          {points.map((p, i) => {
            const [mx, my] = point(i, n, p.mastery)
            const [cx, cy] = point(i, n, p.covered)
            return (
              <g key={p.chapter}>
                <circle cx={cx} cy={cy} r={3.5} className="fill-chart-2 stroke-surface" strokeWidth={2} />
                <circle cx={mx} cy={my} r={active === i ? 6 : 4.5} className="fill-chart-1 stroke-surface" strokeWidth={2} />
              </g>
            )
          })}

          {/* axis labels double as the hover / focus targets */}
          {points.map((p, i) => {
            const [lx, ly] = point(i, n, 100, R + 30)
            const anchor = Math.abs(lx - C) < 8 ? 'middle' : lx > C ? 'start' : 'end'
            return (
              <g
                key={p.chapter}
                tabIndex={0}
                role="button"
                aria-label={`Chương ${p.roman}: ${fmt(p.mastery)} điểm thành thạo, đã làm ${fmt(p.covered)}%`}
                className="cursor-default outline-none [&:focus-visible>rect]:stroke-focus"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <rect x={lx - 34} y={ly - 22} width={68} height={42} rx={8} fill="transparent" strokeWidth={2} />
                <text x={lx} y={ly - 4} textAnchor={anchor} className="fill-ink font-display text-[14px] font-semibold">
                  Ch. {p.roman}
                </text>
                <text x={lx} y={ly + 13} textAnchor={anchor} className="fill-ink-muted text-[12px] tabular-nums">
                  {fmt(p.mastery)} điểm
                </text>
              </g>
            )
          })}
          {/* wedge-shaped hit areas so hovering anywhere near a spoke works */}
          {points.map((p, i) => {
            const [x, y] = point(i, n, 100)
            const [ax, ay] = point(i - 0.5, n, 100)
            const [bx, by] = point(i + 0.5, n, 100)
            return (
              <polygon
                key={`hit-${p.chapter}`}
                points={`${C},${C} ${ax},${ay} ${x},${y} ${bx},${by}`}
                fill="transparent"
                aria-hidden="true"
                onMouseEnter={() => setActive(i)}
              />
            )
          })}
        </svg>
        {hovered && tip && (
          <ChartTooltip x={(tip[0] / SIZE) * 100} y={(tip[1] / SIZE) * 100}>
            <p className="font-medium">
              Chương {hovered.roman}. {hovered.title}
            </p>
            <p className="mt-1 tabular-nums">
              <span className="text-ink-muted">Thành thạo:</span> {fmt(hovered.mastery)}/100
            </p>
            <p className="tabular-nums">
              <span className="text-ink-muted">Đã làm:</span> {hovered.total - hovered.blank}/{hovered.total} câu ({fmt(hovered.covered)}%)
            </p>
          </ChartTooltip>
        )}
      </div>
    </div>
  )
}
