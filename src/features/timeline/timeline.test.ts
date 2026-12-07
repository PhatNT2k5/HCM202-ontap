import { describe, expect, it } from 'vitest'
import type { Question } from '../../data/types'
import { PERIODS } from './events'
import { datedQuestions, firstDate, groupByPeriod, isPeriodQuestion, questionDate } from './timelineQuestions'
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

describe('timeline questions', () => {
  const q = (id: string, question: string, options: Question['options'], answer: Question['answer']): Question => ({
    id,
    exams: [],
    question,
    options,
    answer,
    uncertain: false,
    note: '',
    image: '',
    sources: [],
    chapter: 2,
  })

  it('reads day, month, year and ranges', () => {
    expect(firstDate('Ngày 19/5/1941')).toMatchObject({ year: 1941, month: 5, day: 19, label: '19/5/1941' })
    expect(firstDate('Tháng 6/1919')).toMatchObject({ year: 1919, month: 6, day: undefined, label: '6/1919' })
    expect(firstDate('Năm 1913-1917')?.label).toBe('1913 – 1917')
    expect(firstDate('Từ 1920 đến 1930')?.label).toBe('1920 – 1930')
    expect(firstDate('Tuyên ngôn năm 1776')).toBeNull()
    expect(firstDate('20 câu')).toBeNull()
  })

  it('dates a question by its answer first, then its stem, and skips undated ones', () => {
    expect(questionDate(q('a', 'Năm 1946 đã làm gì?', { A: '19/12/1946', B: '1945' }, ['A']))?.label).toBe('19/12/1946')
    expect(questionDate(q('b', 'Báo cáo 18/2/1930 ví gì?', { A: 'Quả trứng', B: '1925' }, ['A']))?.label).toBe('18/2/1930')
    expect(questionDate(q('c', 'Không có năm?', { A: 'Đúng', B: '1911' }, ['A']))).toBeNull()
  })

  it('sorts by date, merges repeats and files them under periods', () => {
    const items = datedQuestions([
      q('late', 'Việt Minh thành lập khi nào?', { A: '19/5/1941' }, ['A']),
      q('early', 'Ra đi tìm đường cứu nước?', { A: '5/6/1911' }, ['A']),
      q('mid', 'Về nước khi nào?', { A: 'Tháng 1/1941' }, ['A']),
      q('dup', 'Ra đi tìm đường cứu nước ?', { B: '5/6/1911' }, ['B']),
    ])
    expect(items.map((i) => i.question.id)).toEqual(['early', 'mid', 'late'])
    expect(items[0]?.repeats).toBe(2)

    const grouped = groupByPeriod(items, PERIODS)
    expect(grouped.find((g) => g.period.id === '1911-1920')?.total).toBe(1)
    expect(grouped.find((g) => g.period.id === '1941-1969')?.groups).toEqual([
      { label: '1941', items: [items[1], items[2]] },
    ])
  })

  it('tells questions about the periods themselves apart', () => {
    const [period, event] = datedQuestions([
      q('p', 'Giai đoạn nào hình thành cơ bản tư tưởng Hồ Chí Minh?', { A: '1911 đến 1920' }, ['A']),
      q('e', 'Nguyễn Tất Thành ở Anh vào thời gian nào?', { A: '1913-1917' }, ['A']),
    ])
    expect(period && isPeriodQuestion(period)).toBe(true)
    expect(event && isPeriodQuestion(event)).toBe(false)
    expect(period?.fromAnswer).toBe(true)
  })
})
