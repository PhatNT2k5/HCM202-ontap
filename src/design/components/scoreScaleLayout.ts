/** Geometry of the vertical score scale (pure, so it can be tested). */
export const TICKS = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 0]
/** height of the 0–100 track on wide screens, px */
export const H = 340
export const SPRING = { type: 'spring', stiffness: 120, damping: 20 } as const

/** caption + numerals, px */
const NUMBER_H = 132

export const clamp = (v: number) => Math.min(100, Math.max(0, v))
export const yOf = (v: number) => ((100 - clamp(v)) / 100) * H

/**
 * Top of the number block: level with the pointer, kept inside the track and clear of
 * the dashed marker line and its label (the band from 20 px above the line to 4 px below).
 */
export function placeNumber(pointerY: number, markerY: number): number {
  const fit = (top: number) => Math.min(Math.max(top, 0), H - NUMBER_H + 12)
  const top = fit(pointerY - 44)
  const hitsMarker = top < markerY + 4 && top + NUMBER_H > markerY - 20
  return hitsMarker ? fit(markerY + 12) : top
}
