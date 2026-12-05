import { cn } from '../../lib/cn'

interface ProgressBarProps {
  value: number
  max: number
  /** accessible name, e.g. "Tiến độ đề FA24" */
  label: string
  className?: string
}

export function ProgressBar({ value, max, label, className }: ProgressBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      className={cn('h-2 overflow-hidden rounded-full bg-surface-sunk', className)}
    >
      <div className="h-full rounded-full bg-accent-gradient transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  )
}
