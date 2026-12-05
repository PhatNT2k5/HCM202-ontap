import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type RingTone = 'lit' | 'dim' | 'warn'

interface RingBadgeProps {
  /** text under the ring */
  label: string
  /** icon or short value inside the ring */
  children: ReactNode
  tone: RingTone
  /** extra line under the label, e.g. progress "120/259" */
  detail?: string
  /** full sentence for screen readers and the tooltip */
  description: string
  href?: string
  onClick?: () => void
}

/**
 * Round badge of the right panel. Earned = filled gradient ring with a check;
 * not earned = thin outline, faded icon and its progress in words — never colour alone.
 */
export function RingBadge({ label, children, tone, detail, description, href, onClick }: RingBadgeProps) {
  const ring = (
    <span
      className={cn(
        'relative grid size-16 place-items-center rounded-full font-display text-[15px] font-semibold [&>svg]:size-6',
        tone === 'lit' && 'bg-accent-gradient text-accent-on shadow-[0_0_0_6px_var(--accent-soft)]',
        tone === 'dim' && 'border-[1.5px] border-line-strong text-ink-faint',
        tone === 'warn' && 'border-[1.5px] border-line-strong bg-surface text-warn',
      )}
    >
      {children}
      {tone === 'lit' && (
        <span className="absolute -right-0.5 -bottom-0.5 grid size-5 place-items-center rounded-full border-2 border-canvas bg-ink text-canvas [&_svg]:size-3">
          <Check strokeWidth={3} />
        </span>
      )}
    </span>
  )
  const body = (
    <>
      {ring}
      <span className={cn('mt-2.5 text-center text-xs leading-snug font-medium', tone === 'dim' ? 'text-ink-muted' : 'text-ink')}>{label}</span>
      {detail && <span className="text-center text-[11px] leading-snug text-ink-muted">{detail}</span>}
    </>
  )
  const shared = 'group flex w-full flex-col items-center rounded-md px-1 py-2 outline-offset-2'
  if (href) {
    return (
      <a href={href} className={cn(shared, 'hover:bg-surface-soft')} aria-label={description} title={description}>
        {body}
      </a>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cn(shared, 'hover:bg-surface-soft')} aria-label={description} title={description}>
        {body}
      </button>
    )
  }
  return (
    <div className={shared} role="img" aria-label={description} title={description}>
      {body}
    </div>
  )
}
