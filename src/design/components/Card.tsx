import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

/** Flat surface with a hairline border: the app avoids heavy shadows. */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-lg border border-line bg-surface', className)} {...rest} />
}
