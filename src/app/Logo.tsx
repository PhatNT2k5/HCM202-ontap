import { useId } from 'react'

/** Three-leaf mark: one leaf per growth stage of the island. */
export function Logo({ className }: { className?: string }) {
  const id = useId()
  const fill = `url(#${CSS.escape(id)})`
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--accent-from)' }} />
          <stop offset="1" style={{ stopColor: 'var(--accent-to)' }} />
        </linearGradient>
      </defs>
      <path d="M16 15C16 9 19.5 4.5 25 3.5 25.5 9.5 22 14 16 15Z" fill={fill} />
      <path d="M16 15C16 9 12.5 4.5 7 3.5 6.5 9.5 10 14 16 15Z" fill={fill} opacity=".75" />
      <path d="M16 16C10.5 16.5 7 20.5 6.5 26 12 26 16 22 16 16Z" fill={fill} opacity=".9" />
      <path d="M16 15V29" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
