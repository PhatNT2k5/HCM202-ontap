import { Frown, Smile } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** Panel heading with the small tinted square icon of the reference design. */
export function SectionHeading({
  tone = 'good',
  icon,
  children,
  id,
  className,
}: {
  tone?: 'good' | 'bad' | 'plain'
  icon?: ReactNode
  children: ReactNode
  id?: string
  className?: string
}) {
  const glyph = icon ?? (tone === 'bad' ? <Frown /> : <Smile />)
  return (
    <h2 id={id} className={cn('flex items-center gap-2.5 font-display text-lg font-semibold text-ink', className)}>
      <span
        aria-hidden="true"
        className={cn(
          'grid size-6 place-items-center rounded-[7px] [&_svg]:size-4',
          tone === 'good' && 'bg-accent-soft text-accent-ink',
          tone === 'bad' && 'bg-bad-soft text-bad',
          tone === 'plain' && 'bg-surface-soft text-ink-muted',
        )}
      >
        {glyph}
      </span>
      {children}
    </h2>
  )
}
