import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { QUESTION_BY_ID } from '../../data/catalog'
import { tipsByQuestion } from './explanations'

const GROUPS = JSON.parse(readFileSync(new URL('../../data/explain/tips.json', import.meta.url), 'utf8')) as { ids: string[]; tip: string }[]

describe('trap tips', () => {
  it('only point at questions that exist', () => {
    const missing = GROUPS.flatMap((g) => g.ids).filter((id) => !QUESTION_BY_ID.has(id))
    expect(missing).toEqual([])
  })

  it('are written out and attached to at least one question each', () => {
    for (const g of GROUPS) {
      expect(g.ids.length).toBeGreaterThan(0)
      expect(g.tip.length).toBeGreaterThan(40)
    }
  })

  it('collects every tip a question has', () => {
    const tips = tipsByQuestion([
      { ids: ['a', 'b'], tip: 'one' },
      { ids: ['a'], tip: 'two' },
    ])
    expect(tips.get('a')).toEqual(['one', 'two'])
    expect(tips.get('b')).toEqual(['one'])
    expect(tips.has('c')).toBe(false)
  })
})
