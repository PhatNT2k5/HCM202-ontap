import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { QUESTION_BY_ID } from '../../data/catalog'

const TICKED = JSON.parse(
  readFileSync(new URL('../../data/explain/ticked-screenshots.json', import.meta.url), 'utf8'),
) as Record<string, string>

const SOURCE_BY_IMAGE = new Map(
  [...QUESTION_BY_ID.values()].flatMap((q) => q.sources.map((s) => [s.image, s] as const)),
)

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
