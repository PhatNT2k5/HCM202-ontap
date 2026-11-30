import type { ReactNode } from 'react'
import { Close } from './icons'

interface PanelProps {
  title?: ReactNode
  icon?: ReactNode
  children: ReactNode
  onClose?: () => void
  className?: string
  bodyClassName?: string
  actions?: ReactNode
}

/** Plain surface with an optional header row (title, extra actions, close button). */
export function Panel({ title, icon, children, onClose, className = '', bodyClassName = '', actions }: PanelProps) {
  const hasHead = Boolean(title || actions || onClose)
  return (
    <section className={`panel ${className}`}>
      {hasHead && (
        <header className="panel__head">
          {title && (
            <h2 className="panel__title">
              {icon}
              <span>{title}</span>
            </h2>
          )}
          <span className="grow" />
          {actions}
          {onClose && (
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Đóng" title="Đóng (Esc)">
              <Close />
            </button>
          )}
        </header>
      )}
      <div className={`panel__body ${bodyClassName}`}>{children}</div>
    </section>
  )
}
