import type { ReactNode } from 'react'
import { Close, Minus, Square } from './icons'

interface PixelWindowProps {
  title: ReactNode
  icon?: ReactNode
  children: ReactNode
  onClose?: () => void
  className?: string
  bodyClassName?: string
  actions?: ReactNode
}

/** Card styled like an old OS window: title bar with _ □ ✕ controls. */
export function PixelWindow({ title, icon, children, onClose, className = '', bodyClassName = '', actions }: PixelWindowProps) {
  return (
    <section className={`window ${className}`}>
      <div className="window__bar">
        <div className="window__title">
          {icon}
          <span>{title}</span>
        </div>
        {actions}
        <div className="window__btns">
          <span className="window__btn" aria-hidden="true">
            <Minus />
          </span>
          <span className="window__btn" aria-hidden="true">
            <Square />
          </span>
          {onClose ? (
            <button type="button" className="window__btn" onClick={onClose} aria-label="Đóng" title="Đóng">
              <Close />
            </button>
          ) : (
            <span className="window__btn" aria-hidden="true">
              <Close />
            </span>
          )}
        </div>
      </div>
      <div className={`window__body ${bodyClassName}`}>{children}</div>
    </section>
  )
}
