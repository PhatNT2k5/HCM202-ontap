import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { QUESTIONS } from '../../data/catalog'

const BASIS = JSON.parse(
  readFileSync(new URL('../../data/explain/answer-basis.json', import.meta.url), 'utf8'),
) as Record<string, string>

describe('answer basis shown in the explanation', () => {
  it('covers every FE question and nothing else', () => {
    expect(Object.keys(BASIS).sort()).toEqual(QUESTIONS.map((q) => q.id).sort())
    for (const [id, text] of Object.entries(BASIS)) expect(text.trim(), id).not.toBe('')
  })

  it('names the printed key for questions on the FA26 C1/C2 papers', () => {
    for (const q of QUESTIONS) {
      const printed = q.sources.some((s) => s.exam === 'FA26 C1' || s.exam === 'FA26 C2')
      expect(BASIS[q.id].startsWith('Đáp án in sẵn trên đề'), q.id).toBe(printed)
    }
  })

  it('says a doubtful answer is still doubtful', () => {
    for (const q of QUESTIONS.filter((x) => x.uncertain)) expect(BASIS[q.id], q.id).toContain('chưa chắc')
  })
})
