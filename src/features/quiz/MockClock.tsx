import { Clock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import { clockLevel, crossedWarning, formatClock, remainingMs, startCountdown } from './timer'

/**
 * Countdown of a mock exam. The deadline is absolute, so a reload continues where it was;
 * `onExpire` runs once when time is up (also right away if it already is).
 */
export function MockClock({ deadline, onExpire }: { deadline: number; onExpire: () => void }) {
  const [left, setLeft] = useState(() => remainingMs(deadline, Date.now()))
  const [warning, setWarning] = useState('')
  const expireRef = useRef(onExpire)
  useEffect(() => {
    expireRef.current = onExpire
  })

  useEffect(() => {
    let previous = remainingMs(deadline, Date.now())
    return startCountdown({
      deadline,
      onTick: (ms) => {
        const said = crossedWarning(previous, ms)
        if (said) setWarning(said)
        previous = ms
        setLeft(ms)
      },
      onExpire: () => expireRef.current(),
    })
  }, [deadline])

  const level = clockLevel(left)
  return (
    <>
      <span
        role="timer"
        aria-label={`Thời gian còn lại ${formatClock(left)}`}
        className={cn(
          'inline-flex h-10 items-center gap-2 rounded-md px-3 font-display text-lg font-semibold tabular-nums',
          level === 'normal' && 'bg-surface-soft text-ink',
          level === 'low' && 'bg-warn-soft text-warn',
          level === 'critical' && 'bg-bad-soft text-bad',
        )}
      >
        <Clock className="size-4.5" aria-hidden="true" />
        {formatClock(left)}
        {level !== 'normal' && <span className="text-xs font-medium">{level === 'critical' ? 'sắp hết' : 'còn ít'}</span>}
      </span>
      <span className="sr-only" aria-live="assertive">
        {warning}
      </span>
    </>
  )
}
