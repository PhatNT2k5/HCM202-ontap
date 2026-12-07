import { describe, expect, it } from 'vitest'
import { PERIODS } from './events'
import { countYearMentions } from './yearCounts'

describe('countYearMentions', () => {
  it('counts each year once per question, across stem and options', () => {
    const counts = countYearMentions([
      { question: 'Năm 1911 và lại 1911?', options: { A: '1920', B: '1911' } },
      { question: 'Không có năm', options: { A: '20 câu' } },
      { question: 'Từ 1930 đến 1945', options: {} },
    ])
    expect(counts.get(1911)).toBe(1)
    expect(counts.get(1920)).toBe(1)
    expect(counts.get(1930)).toBe(1)
    expect(counts.get(1945)).toBe(1)
    expect(counts.has(20)).toBe(false)
  })
})

describe('timeline data', () => {
  it('keeps events in date order inside every period, and periods in order', () => {
    const years = PERIODS.flatMap((p) => p.events.map((e) => e.year))
    expect(years).toEqual([...years].sort((a, b) => a - b))
  })

  it('shows the year it sorts by', () => {
    for (const e of PERIODS.flatMap((p) => p.events)) expect(e.when).toContain(String(e.year))
  })
})
