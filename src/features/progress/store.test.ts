import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { QUESTION_BY_ID } from '../../data/catalog'
import { EMPTY_PROGRESS, PROGRESS_KEY, type KeyValueStorage, createProgressStore, parseProgress } from './store'

/** Raw localStorage value written by app v1 on the live site (exam in progress, running mock, one finished run). */
const V1_RAW = readFileSync(new URL('./__fixtures__/progress-v1.json', import.meta.url), 'utf8').trim()
const known = (id: string) => QUESTION_BY_ID.has(id)

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v
    },
    removeItem: (k) => {
      delete data[k]
    },
  }
}

function open(initial?: Record<string, string>) {
  const storage = memoryStorage(initial)
  const p = createProgressStore({ storage, knownQuestion: known, now: () => 42 })
  return { storage, ...p }
}

describe('reading progress saved by app v1', () => {
  it('uses the same key as v1', () => {
    expect(PROGRESS_KEY).toBe('hcm202:progress:v1')
  })

  it('loads every field of a real v1 snapshot unchanged', () => {
    const { store } = open({ [PROGRESS_KEY]: V1_RAW })
    expect(store.getState()).toEqual(JSON.parse(V1_RAW))
    const s = store.getState()
    expect(s.active['exam:HCM202-SP24-FE'].answers).toEqual({ 'sp24-001': ['A'], 'fa24-re-049': ['B'], 'fa24-033': ['C'] })
    expect(s.active.mock.deadline).toBe(1796445385514)
  })

  it('writes back the plain v1 shape (no zustand wrapper), byte for byte after a no-op change', () => {
    const { storage, store, actions } = open({ [PROGRESS_KEY]: V1_RAW })
    actions.dropSession('does-not-exist') // no-op: must not rewrite anything
    expect(storage.data[PROGRESS_KEY]).toBe(V1_RAW)
    store.setState({ ...store.getState() }) // forces a write of the same content
    expect(storage.data[PROGRESS_KEY]).toBe(V1_RAW)
    expect(Object.keys(JSON.parse(storage.data[PROGRESS_KEY]))).toEqual(['stats', 'wrong', 'sessions', 'active'])
  })

  it('new optional fields are additive and keep unknown fields from other versions', () => {
    const raw = JSON.stringify({ ...JSON.parse(V1_RAW), futureField: { x: 1 } })
    const { storage, actions } = open({ [PROGRESS_KEY]: raw })
    actions.setRetry(['fa24-033', 'sp24-001', 'fa24-033'])
    actions.markClustersSeen([3, 1])
    const saved = JSON.parse(storage.data[PROGRESS_KEY])
    expect(saved.futureField).toEqual({ x: 1 })
    expect(saved.retry).toEqual(['fa24-033', 'sp24-001'])
    expect(saved.seenClusters).toEqual([1, 3])
    // everything v1 reads is still there and unchanged
    for (const key of ['stats', 'wrong', 'sessions', 'active']) expect(saved[key]).toEqual(JSON.parse(V1_RAW)[key])
  })

  it('drops wrong-list ids that no longer exist, like v1', () => {
    const raw = JSON.stringify({ ...JSON.parse(V1_RAW), wrong: ['sp24-001', 'removed-id'] })
    expect(parseProgress(raw, known).wrong).toEqual(['sp24-001'])
  })
})

describe('broken or missing storage never breaks the app', () => {
  it.each([
    ['nothing stored', null],
    ['invalid JSON', '{not json'],
    ['a JSON array', '[1,2]'],
    ['a JSON string', '"hello"'],
  ])('%s → empty progress', (_, raw) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(parseProgress(raw, known)).toEqual(EMPTY_PROGRESS)
  })

  it('fields of the wrong type fall back to empty, the rest is kept', () => {
    const s = parseProgress(JSON.stringify({ stats: 5, wrong: 'x', sessions: {}, active: [], seenClusters: [2] }), known)
    expect(s).toMatchObject({ stats: {}, wrong: [], sessions: [], active: {}, seenClusters: [2] })
  })

  it('storage that throws on read and write (private mode, quota) still records in memory', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const throwing: KeyValueStorage = {
      getItem: () => {
        throw new Error('SecurityError')
      },
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
      removeItem: () => {
        throw new Error('SecurityError')
      },
    }
    const { store, actions } = createProgressStore({ storage: throwing, knownQuestion: known })
    actions.recordAnswer('fa24-001', false)
    expect(store.getState().wrong).toEqual(['fa24-001'])
    actions.resetProgress()
    expect(store.getState()).toEqual(EMPTY_PROGRESS)
  })

  it('works with no storage at all', () => {
    const { store, actions } = createProgressStore({ storage: null, knownQuestion: known })
    actions.recordAnswer('fa24-001', true)
    expect(store.getState().stats['fa24-001'].correct).toBe(1)
  })
})

describe('recording answers', () => {
  it('wrong then right: stats accumulate, the id leaves the wrong list', () => {
    const { store, actions } = open()
    actions.recordAnswer('fa24-001', false)
    actions.recordAnswer('fa24-001', false)
    expect(store.getState().wrong).toEqual(['fa24-001'])
    actions.recordAnswer('fa24-001', true)
    expect(store.getState().stats['fa24-001']).toEqual({ attempts: 3, correct: 1, lastCorrect: true, lastAt: 42 })
    expect(store.getState().wrong).toEqual([])
  })

  it('a mock exam submit records many answers at once', () => {
    const { store, actions } = open()
    actions.recordAnswers([
      { id: 'fa24-001', correct: true },
      { id: 'fa24-002', correct: false },
    ])
    expect(store.getState().wrong).toEqual(['fa24-002'])
    expect(Object.keys(store.getState().stats)).toEqual(['fa24-001', 'fa24-002'])
  })

  it('history keeps the newest 200 runs', () => {
    const { store, actions } = open()
    for (let i = 0; i < 205; i++) {
      actions.addSessionRecord({ id: `r${i}`, mode: 'random', label: '', total: 1, correct: 1, answered: 1, durationSec: 1, finishedAt: i })
    }
    expect(store.getState().sessions).toHaveLength(200)
    expect(store.getState().sessions[0].id).toBe('r204')
  })

  it('saving a run in progress persists it immediately (reload-safe)', () => {
    const { storage, actions } = open()
    actions.saveSession({
      key: 'mock',
      mode: 'mock',
      label: 'Thi thử',
      questionIds: ['fa24-001'],
      answers: { 'fa24-001': ['A'] },
      index: 0,
      startedAt: 1,
      deadline: 3_600_001,
      finished: false,
      flagged: ['fa24-001'],
    })
    const saved = JSON.parse(storage.data[PROGRESS_KEY])
    expect(saved.active.mock).toMatchObject({ deadline: 3_600_001, answers: { 'fa24-001': ['A'] }, flagged: ['fa24-001'] })
  })

  it('reset removes the key, like v1', () => {
    const { storage, actions } = open({ [PROGRESS_KEY]: V1_RAW })
    actions.resetProgress()
    expect(storage.data[PROGRESS_KEY]).toBeUndefined()
  })

  it('reload picks up what another tab wrote', () => {
    const { storage, store, reload } = open()
    storage.data[PROGRESS_KEY] = V1_RAW
    reload()
    expect(store.getState().wrong).toEqual(['sp24-001', 'fa24-033'])
  })
})
