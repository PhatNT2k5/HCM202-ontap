import type { ReactNode } from 'react'
import { Breadcrumb, type Crumb } from '../design/components/Breadcrumb'
import { cn } from '../lib/cn'

interface PageLayoutProps {
  crumbs: Crumb[]
  /** right column on wide screens, below the content otherwise */
  aside?: ReactNode
  /** accessible name of the aside */
  asideLabel?: string
  /** something on the breadcrumb row's right side */
  toolbar?: ReactNode
  children: ReactNode
  className?: string
}

export function PageLayout({ crumbs, aside, asideLabel, toolbar, children, className }: PageLayoutProps) {
  return (
    <div className={cn('mx-auto w-full max-w-[1480px] px-4 pt-5 pb-8 md:px-8 md:pt-7', className)}>
      <div className="mb-5 flex min-h-9 items-center justify-between gap-4 md:mb-7">
        <Breadcrumb items={crumbs} />
        {toolbar}
      </div>
      <div className={aside ? 'grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:gap-8' : undefined}>
        <div className="min-w-0">{children}</div>
        {aside && (
          <aside aria-label={asideLabel} className="min-w-0">
            {aside}
          </aside>
        )}
      </div>
    </div>
  )
}

/** The page's own h1 with an optional line under it. */
export function PageTitle({ children, lead, extra }: { children: ReactNode; lead?: ReactNode; extra?: ReactNode }) {
  return (
    <header className="mb-6 md:mb-8">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="font-display text-[28px] leading-tight font-semibold md:text-4xl">{children}</h1>
        {extra}
      </div>
      {lead && <p className="mt-2 max-w-2xl text-[15px] text-ink-muted">{lead}</p>}
    </header>
  )
}
