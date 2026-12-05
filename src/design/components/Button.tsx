import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonClass'

interface Common {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: ReactNode
  /** icon after the label */
  trailing?: ReactNode
}

export function Button({ variant, size, icon, trailing, className, children, type = 'button', ...rest }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
      {trailing}
    </button>
  )
}

export function ButtonLink({ variant, size, icon, trailing, className, children, ...rest }: Common & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a className={buttonClass(variant, size, className)} {...rest}>
      {icon}
      {children}
      {trailing}
    </a>
  )
}
