import type { ReactNode } from 'react'

/**
 * Hover / focus card over a chart. `x` and `y` are percentages of the chart box (the
 * parent must be `relative`); x is kept away from the edges so the card never overflows.
 */
export function ChartTooltip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 w-max max-w-[240px] -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-sm border border-line bg-surface px-3 py-2 text-sm text-ink shadow-soft"
      style={{ left: `${Math.min(80, Math.max(20, x))}%`, top: `${y}%` }}
    >
      {children}
    </div>
  )
}

/** Small colour key: a swatch (or a dashed line) and a label in text ink. */
export function LegendItem({ swatch, children }: { swatch: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className={swatch} />
      {children}
    </span>
  )
}
