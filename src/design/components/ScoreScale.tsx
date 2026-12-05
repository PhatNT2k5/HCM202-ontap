import { motion } from 'motion/react'
import { cn } from '../../lib/cn'

export interface ScaleMarker {
  value: number
  label: string
}

interface ScoreScaleProps {
  /** 0–100, position of the pointer */
  value: number
  /** the big number, already formatted */
  display: string
  /** small uppercase caption above the number, e.g. "Điểm thành thạo" */
  caption: string
  /** dashed reference line, e.g. { value: 80, label: 'Mục tiêu' } */
  marker: ScaleMarker
  className?: string
}

const TICKS = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 0]
/** height of the 0–100 track on wide screens, px */
const H = 340
const SPRING = { type: 'spring', stiffness: 120, damping: 20 } as const

/** caption + numerals, px */
const NUMBER_H = 132

const clamp = (v: number) => Math.min(100, Math.max(0, v))
const yOf = (v: number) => ((100 - clamp(v)) / 100) * H

/**
 * Top of the number block: level with the pointer, kept inside the track and clear of
 * the dashed marker line and its label (the band from 20 px above the line to 4 px below).
 */
export function placeNumber(pointerY: number, markerY: number): number {
  const fit = (top: number) => Math.min(Math.max(top, 0), H - NUMBER_H + 12)
  const top = fit(pointerY - 44)
  const hitsMarker = top < markerY + 4 && top + NUMBER_H > markerY - 20
  return hitsMarker ? fit(markerY + 12) : top
}

/**
 * The reference design's vertical 0–100 scale: ticks, a dashed target line and a pointer,
 * with the very large score beside it. Below `md` it lays out horizontally under the number.
 */
export function ScoreScale({ value, display, caption, marker, className }: ScoreScaleProps) {
  const numberTop = placeNumber(yOf(value), yOf(marker.value))
  return (
    <figure className={cn('m-0', className)}>
      <figcaption className="sr-only">
        {caption}: {display} trên thang 100. {marker.label}: {marker.value}.
      </figcaption>

      {/* wide: vertical scale */}
      <div className="relative hidden md:block" style={{ height: H + 16 }} aria-hidden="true">
        <div className="absolute top-2 left-0 w-12" style={{ height: H }}>
          {TICKS.map((t) => (
            <div key={t} className="absolute right-0 flex -translate-y-1/2 items-center gap-2" style={{ top: yOf(t) }}>
              <span className="w-7 text-right text-[11px] font-medium text-ink-muted tabular-nums">{t}</span>
              <span className={cn('h-px bg-ink/70', t % 50 === 0 ? 'w-4' : 'w-2.5')} />
            </div>
          ))}
        </div>
        <div className="absolute top-2 right-0 left-12" style={{ transform: `translateY(${yOf(marker.value)}px)` }}>
          <div className="border-t border-dashed border-ink/50" />
          <span className="absolute -top-5 right-0 text-[11px] font-semibold tracking-wider text-ink uppercase">
            {marker.label} {marker.value}
          </span>
        </div>
        <motion.span
          className="absolute top-2 left-13 -mt-[6px] size-0 border-y-[6px] border-r-[9px] border-y-transparent border-r-ink"
          initial={false}
          animate={{ y: yOf(value) }}
          transition={SPRING}
        />
        <motion.div className="absolute top-2 right-0 left-20" initial={false} animate={{ y: numberTop }} transition={SPRING}>
          <ScoreText caption={caption} display={display} />
        </motion.div>
      </div>

      {/* narrow: number, then a horizontal scale */}
      <div className="md:hidden" aria-hidden="true">
        <ScoreText caption={caption} display={display} />
        <div className="relative mx-2 mt-6 mb-2 h-9">
          <div className="absolute inset-x-0 top-3 h-px bg-ink/70" />
          {TICKS.filter((t) => t % 20 === 0).map((t) => (
            <div key={t} className="absolute top-3 flex -translate-x-1/2 flex-col items-center" style={{ left: `${t}%` }}>
              <span className="h-2 w-px bg-ink/70" />
              <span className="mt-0.5 text-[11px] font-medium text-ink-muted tabular-nums">{t}</span>
            </div>
          ))}
          <div className="absolute -top-2 h-7 border-l border-dashed border-ink/60" style={{ left: `${marker.value}%` }} />
          <motion.span
            className="absolute -top-1 -ml-[6px] size-0 border-x-[6px] border-t-[9px] border-x-transparent border-t-ink"
            initial={false}
            animate={{ left: `${clamp(value)}%` }}
            transition={SPRING}
          />
        </div>
      </div>
    </figure>
  )
}

function ScoreText({ caption, display }: { caption: string; display: string }) {
  return (
    <div>
      <p className="font-display text-[13px] font-semibold tracking-wider text-ink uppercase">{caption}</p>
      <p className="mt-1 font-display text-score font-semibold text-ink tabular-nums">{display}</p>
    </div>
  )
}
