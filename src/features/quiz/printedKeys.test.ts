import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { QUESTION_BY_ID } from '../../data/catalog'

const PRINTED = JSON.parse(
  readFileSync(new URL('../../data/explain/printed-keys.json', import.meta.url), 'utf8'),
) as Record<string, { printed: string; reason: string }>

const SOURCE_BY_IMAGE = new Map(
  [...QUESTION_BY_ID.values()].flatMap((q) => q.sources.map((s) => [s.image, s] as const)),
)

const TICKED = JSON.parse(
  readFileSync(new URL('../../data/explain/ticked-screenshots.json', import.meta.url), 'utf8'),
) as Record<string, string>

describe('checkboxes ticked on mid-exam screenshots', () => {
  it('point at a real source image and differ from the graded answer', () => {
    for (const [image, letters] of Object.entries(TICKED)) {
      const source = SOURCE_BY_IMAGE.get(image)
      expect(source, image).toBeDefined()
      expect(letters, image).toMatch(/^[A-D]+$/)
      expect(letters, image).not.toBe(source?.answer)
    }
  })
})

describe('keys printed on screenshots', () => {
  it('point at a real source image', () => {
    const missing = Object.keys(PRINTED).filter((image) => !SOURCE_BY_IMAGE.has(image))
    expect(missing).toEqual([])
  })

  it('only list keys that disagree with the graded answer, with a reason', () => {
    for (const [image, { printed, reason }] of Object.entries(PRINTED)) {
      expect(printed, image).toMatch(/^[A-D]+$/)
      expect(printed, image).not.toBe(SOURCE_BY_IMAGE.get(image)?.answer)
      expect(reason.length, image).toBeGreaterThan(30)
    }
  })
})
