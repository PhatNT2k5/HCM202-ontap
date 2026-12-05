import { describe, expect, it } from 'vitest'
import { EMPTY_PROGRESS, type ProgressState, type SavedSession, type SessionRecord } from '../progress/store'
import { canonicalJson, mergeProgress } from './merge'

const stat = (lastCorrect: boolean, lastAt: number, attempts = 1) => ({ attempts, correct: lastCorrect ? 1 : 0, lastCorrect, lastAt })
const state = (over: Partial<ProgressState>): ProgressState => ({ ...EMPTY_PROGRESS, ...over })
const record = (id: string, finishedAt: number): SessionRecord => ({
  id,
  mode: 'exam',
  label: id,
  total: 10,
  correct: 5,
  answered: 10,
  durationSec: 60,
  finishedAt,
})
const run = (over: Partial<SavedSession>): SavedSession => ({
  key: 'chapter:1',
  mode: 'chapter',
  label: 'Chương I',
  questionIds: ['a', 'b', 'c'],
  answers: {},
  index: 0,
  startedAt: 100,
  finished: false,
  ...over,
})

describe('mergeProgress', () => {
  it('keeps the more recent answer of each question and the questions only one device has', () => {
    const local = state({ stats: { a: stat(true, 10), b: stat(false, 50) } })
    const remote = state({ stats: { a: stat(false, 20), c: stat(true, 5) } })
    expect(mergeProgress(local, remote).stats).toEqual({ a: stat(false, 20), b: stat(false, 50), c: stat(true, 5) })
  })

  it('lists a question as wrong only while its latest answer is wrong', () => {
    const local = state({ stats: { a: stat(false, 10), b: stat(false, 30) }, wrong: ['a', 'b'] })
    const remote = state({ stats: { a: stat(true, 20), b: stat(true, 5), c: stat(false, 1) }, wrong: ['c'] })
    expect(mergeProgress(local, remote).wrong).toEqual(['b', 'c'])
  })

  it('joins the finished-run history, newest first, without duplicates', () => {
    const local = state({ sessions: [record('x', 30), record('y', 10)] })
    const remote = state({ sessions: [record('z', 20), record('y', 10)] })
    expect(mergeProgress(local, remote).sessions.map((s) => s.id)).toEqual(['x', 'z', 'y'])
  })

  it('keeps the newer run of a list, or the one further along when it is the same run', () => {
    const older = run({ startedAt: 100, answers: { a: ['A'], b: ['B'] } })
    const newer = run({ startedAt: 200 })
    expect(mergeProgress(state({ active: { 'chapter:1': older } }), state({ active: { 'chapter:1': newer } })).active['chapter:1']).toBe(newer)

    const ahead = run({ answers: { a: ['A'], b: ['B'] } })
    const behind = run({ answers: { a: ['A'] } })
    expect(mergeProgress(state({ active: { k: behind } }), state({ active: { k: ahead } })).active.k).toBe(ahead)
    expect(mergeProgress(state({ active: { k: behind } }), state({ active: { k: { ...behind, finished: true } } })).active.k.finished).toBe(true)
  })

  it('unites the island clusters already shown and keeps fields it does not know', () => {
    const local = { ...state({ seenClusters: [3, 1] }), extra: 'local' } as ProgressState
    const remote = { ...state({ seenClusters: [2, 1], retry: ['q'] }), other: 1 } as ProgressState
    const merged = mergeProgress(local, remote) as ProgressState & { extra: string; other: number }
    expect(merged.seenClusters).toEqual([1, 2, 3])
    expect(merged.retry).toEqual(['q'])
    expect(merged.extra).toBe('local')
    expect(merged.other).toBe(1)
  })

  it('merging a state with itself changes nothing, whatever the key order', () => {
    const s = state({ stats: { b: stat(true, 2), a: stat(false, 1) }, wrong: ['a'], sessions: [record('x', 1)], active: { k: run({}) } })
    const shuffled = state({ ...s, stats: { a: s.stats.a, b: s.stats.b } })
    expect(canonicalJson(mergeProgress(s, shuffled))).toBe(canonicalJson(s))
  })
})
