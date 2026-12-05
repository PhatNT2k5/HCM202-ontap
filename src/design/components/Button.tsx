import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type ButtonVariant = 'accent' | 'soft' | 'solid' | 'outline' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'

const BASE =
  'inline-flex select-none items-center justify-center gap-2 rounded-md font-display font-medium whitespace-nowrap transition-[background-color,color,border-color,filter] duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[1.15em] [&_svg]:shrink-0'

const VARIANTS: Record<ButtonVariant, string> = {
  accent: 'bg-accent-gradient text-accent-on hover:brightness-105',
  soft: 'bg-surface-soft text-ink hover:bg-accent-soft',
  solid: 'bg-ink text-canvas hover:opacity-90',
  outline: 'border border-line bg-surface text-ink hover:border-line-strong',
  ghost: 'text-ink-muted hover:bg-surface-soft hover:text-ink',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-4 text-[15px]',
  lg: 'h-14 px-6 text-base',
}

export function buttonClass(variant: ButtonVariant = 'soft', size: ButtonSize = 'md', extra?: string): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], extra)
}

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
