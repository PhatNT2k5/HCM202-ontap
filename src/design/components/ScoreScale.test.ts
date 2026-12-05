import { describe, expect, it } from 'vitest'
import { placeNumber } from './scoreScaleLayout'

describe('placeNumber', () => {
  const markerY = 68 // target 80 on a 340 px track

  it('sits level with the pointer when the marker is far away', () => {
    expect(placeNumber(170, markerY)).toBe(126)
  })

  it('stays inside the track at both ends', () => {
    expect(placeNumber(340, markerY)).toBe(220)
    expect(placeNumber(0, 300)).toBe(0)
  })

  it('drops below the target line instead of covering it', () => {
    const top = placeNumber(34, markerY)
    expect(top).toBeGreaterThanOrEqual(markerY + 4)
  })
})
