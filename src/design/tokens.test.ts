import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8')

/** Hex custom properties of one theme block. */
function theme(selector: string): Record<string, string> {
  const start = css.indexOf(selector)
  const block = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start))
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]))
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** WCAG AA: 4.5 for body text, 3 for large text (≥ 24 px / bold 19 px), icons and focus rings. */
const TEXT: [string, string][] = [
  ['ink', 'canvas'],
  ['ink', 'surface'],
  ['ink', 'surface-soft'],
  ['ink', 'accent-soft'],
  ['accent-on', 'accent-from'],
  ['accent-on', 'accent-to'],
  ['ink-muted', 'canvas'],
  ['ink-muted', 'surface'],
  ['ink-muted', 'surface-soft'],
  ['accent-ink', 'canvas'],
  ['accent-ink', 'surface'],
  ['accent-ink', 'accent-soft'],
  ['good', 'good-soft'],
  ['good', 'surface'],
  ['bad', 'bad-soft'],
  ['bad', 'surface'],
  ['warn', 'warn-soft'],
  ['rail-active-ink', 'rail-active'],
  ['strip-ink', 'strip-from'],
  ['strip-ink', 'strip-to'],
]
const LARGE: [string, string][] = [
  ['ink-faint', 'canvas'],
  ['ink-faint', 'surface'],
  ['focus', 'canvas'],
  ['focus', 'surface'],
]

describe.each([
  ['light', ':root,'],
  ['dark', "[data-theme='dark']"],
])('%s theme contrast', (_, selector) => {
  const t = theme(selector)

  it.each(TEXT)('%s on %s ≥ 4.5', (fg, bg) => {
    expect(t[fg], fg).toBeDefined()
    expect(t[bg], bg).toBeDefined()
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5)
  })

  it.each(LARGE)('%s on %s ≥ 3', (fg, bg) => {
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(3)
  })
})
