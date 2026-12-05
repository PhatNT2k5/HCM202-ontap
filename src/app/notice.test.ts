import { describe, expect, it } from 'vitest'
import { levelOf, type ChapterMastery } from '../features/progress/mastery'
import type { SavedSession } from '../features/progress/store'
import { pickNotice, type NoticeInput } from './notice'

const NOW = Date.UTC(2026, 11, 5, 3, 0, 0)

function session(over: Partial<SavedSession>): SavedSession {
  return {
    key: 'exam:SP24',
    mode: 'exam',
    label: 'Đề SP24',
    examId: 'SP24',
    questionIds: ['a', 'b', 'c'],
    answers: {},
    index: 0,
    startedAt: NOW - 1000,
    finished: false,
    ...over,
  }
}

function chapter(over: Partial<ChapterMastery>): ChapterMastery {
  return { chapter: 1, score: 0, done: 0, total: 10, complete: false, ...over }
}

function input(over: Partial<NoticeInput> = {}): NoticeInput {
  return {
    needRefresh: false,
    offlineReady: false,
    progress: { active: {}, wrong: [] },
    summary: { done: 0, chapters: [], toNextLevel: 20, level: levelOf(0) },
    now: NOW,
    chapterName: (id) => `Chương ${id}`,
    ...over,
  }
}

describe('pickNotice', () => {
  it('greets a learner with no answers yet', () => {
    expect(pickNotice(input()).id).toBe('welcome')
  })

  it('puts an app update first', () => {
    const n = pickNotice(input({ needRefresh: true, progress: { active: {}, wrong: ['x'] } }))
    expect(n.id).toBe('update')
    expect(n.action?.kind).toBe('update')
  })

  it('announces offline readiness after an update but before progress', () => {
    expect(pickNotice(input({ offlineReady: true, progress: { active: {}, wrong: ['x'] } })).id).toBe('offline')
    expect(pickNotice(input({ offlineReady: true, needRefresh: true })).id).toBe('update')
  })

  it('prefers a running mock over other unfinished runs', () => {
    const active = {
      'exam:SP24': session({ answers: { a: ['A'] } }),
      mock: session({ key: 'mock', mode: 'mock', label: 'Thi thử', examId: undefined, deadline: NOW + 60_000 }),
    }
    const n = pickNotice(input({ progress: { active, wrong: ['x'] } }))
    expect(n.id).toBe('mock')
    expect(n.action).toEqual({ kind: 'link', label: 'Vào bài thi', href: '#/quiz?mode=mock&resume=1' })
  })

  it('says when a mock has run out of time', () => {
    const active = { mock: session({ key: 'mock', mode: 'mock', label: 'Thi thử', deadline: NOW - 1 }) }
    expect(pickNotice(input({ progress: { active, wrong: [] } })).text).toContain('đã hết giờ')
  })

  it('offers the newest unfinished run that has answers', () => {
    const active = {
      'exam:SP24': session({ answers: { a: ['A'] }, startedAt: NOW - 5000 }),
      'chapter:3': session({ key: 'chapter:3', mode: 'chapter', label: 'Chương III', examId: undefined, chapter: 3, answers: { a: ['B'], b: ['C'] } }),
      'exam:FA25': session({ key: 'exam:FA25', label: 'Đề FA25', answers: {} }),
    }
    const n = pickNotice(input({ progress: { active, wrong: [] }, summary: { done: 3, chapters: [], toNextLevel: 19, level: levelOf(1) } }))
    expect(n.id).toBe('resume')
    expect(n.text).toBe('Chương III đang làm dở: 2/3 câu.')
    expect(n.action).toMatchObject({ href: '#/quiz?mode=chapter&chapter=3&resume=1' })
  })

  it('ignores finished runs and untouched ones', () => {
    const active = { 'exam:SP24': session({ answers: { a: ['A'] }, finished: true }), 'exam:FA25': session({ key: 'exam:FA25' }) }
    expect(pickNotice(input({ progress: { active, wrong: ['q'] } })).id).toBe('wrong')
  })

  it('counts wrong answers waiting', () => {
    const n = pickNotice(input({ progress: { active: {}, wrong: ['a', 'b'] }, summary: { done: 2, chapters: [], toNextLevel: 20, level: levelOf(0) } }))
    expect(n.id).toBe('wrong')
    expect(n.text.startsWith('2 câu sai')).toBe(true)
  })

  it('nudges the started chapter closest to completion', () => {
    const chapters = [chapter({ chapter: 2, score: 58, done: 5 }), chapter({ chapter: 4, score: 66.5, done: 8 }), chapter({ chapter: 5, score: 80, done: 9, complete: true })]
    const n = pickNotice(input({ summary: { done: 22, chapters, toNextLevel: 1, level: levelOf(19) } }))
    expect(n.id).toBe('chapter')
    expect(n.text).toContain('Chương 4 còn 3,5 điểm')
  })

  it('skips chapters too far from completion and falls back to the next level', () => {
    const chapters = [chapter({ chapter: 2, score: 30, done: 5 })]
    const n = pickNotice(input({ summary: { done: 5, chapters, toNextLevel: 12.25, level: levelOf(7.75) } }))
    expect(n.id).toBe('level')
    expect(n.text).toBe('Còn 12,3 điểm thành thạo nữa để đảo lên cấp 2.')
  })

  it('has a message for a full forest', () => {
    const n = pickNotice(input({ summary: { done: 518, chapters: [], toNextLevel: null, level: levelOf(90) } }))
    expect(n.id).toBe('top')
  })
})
