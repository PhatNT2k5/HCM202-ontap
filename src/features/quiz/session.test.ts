import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EXAM_BY_ID, PT_EXAM_ID, QUESTION_BY_ID, TEACHER_ALL_ID, TEACHER_SET_BY_ID, isTeacherQuestion } from '../../data/catalog'
import { EMPTY_PROGRESS, type ProgressState } from '../progress/store'
import { TIMELINE_SET_BY_ID } from '../timeline/reviewData'
import { configFromParams, createSession, isResumable, planStart, sessionKey, toggleFlag, toggleLetter } from './session'
import { partIds } from './parts'
import { formatClock, remainingMs } from './timer'

const V1 = JSON.parse(readFileSync(new URL('../progress/__fixtures__/progress-v1.json', import.meta.url), 'utf8')) as ProgressState
const params = (q: string) => new URLSearchParams(q)
const NOW = 1_800_000_000_000

describe('URLs from app v1 still work', () => {
  it.each([
    ['mode=exam&exam=HCM202-FA24-FE', 'exam:HCM202-FA24-FE'],
    ['mode=chapter&chapter=3', 'chapter:3'],
    ['mode=teacher&exam=thay-2', 'teacher:thay-2'],
    ['mode=random&n=30&ch=1,3&skip=1', 'random'],
    ['mode=mock&n=60&min=60', 'mock'],
    ['mode=wrong', 'wrong'], // PWA shortcut "Ôn câu sai"
  ])('%s', (query, key) => {
    const cfg = configFromParams(params(query))
    expect(cfg).not.toBeNull()
    if (cfg) expect(sessionKey(cfg)).toBe(key)
  })

  it('parses filters', () => {
    expect(configFromParams(params('mode=random&n=30&ch=1,3,9&skip=1'))).toMatchObject({
      count: 30,
      chapters: [1, 3],
      skipUncertain: true,
    })
  })

  it('rejects unknown modes', () => {
    expect(configFromParams(params('mode=hack'))).toBeNull()
    expect(planStart(params(''), EMPTY_PROGRESS)).toEqual({ kind: 'invalid' })
  })
})

describe('createSession', () => {
  it('exam mode keeps the original paper order', () => {
    const s = createSession({ mode: 'exam', examId: 'HCM202-SP24-FE' }, EMPTY_PROGRESS, NOW)
    expect(s?.questionIds).toEqual(EXAM_BY_ID.get('HCM202-SP24-FE')?.questionIds)
    expect(s?.deadline).toBeUndefined()
  })

  it('mock mode has an absolute deadline', () => {
    const s = createSession({ mode: 'mock', count: 60, minutes: 45 }, EMPTY_PROGRESS, NOW)
    expect(s?.questionIds).toHaveLength(60)
    expect(new Set(s?.questionIds).size).toBe(60)
    expect(s?.deadline).toBe(NOW + 45 * 60_000)
  })

  it('random mode respects chapter filter and uncertain skip', () => {
    const s = createSession({ mode: 'random', count: 500, chapters: [1], skipUncertain: true }, EMPTY_PROGRESS, NOW)
    const qs = (s?.questionIds ?? []).map((id) => QUESTION_BY_ID.get(id))
    expect(qs.length).toBeGreaterThan(0)
    expect(qs.every((q) => q?.chapter === 1 && !q.uncertain)).toBe(true)
  })

  it('wrong mode uses the wrong list; empty list → no session', () => {
    expect(createSession({ mode: 'wrong' }, EMPTY_PROGRESS, NOW)).toBeNull()
    const s = createSession({ mode: 'wrong' }, { wrong: ['fa24-001', 'fa24-002'] }, NOW)
    expect(s?.questionIds.slice().sort()).toEqual(['fa24-001', 'fa24-002'])
  })

  it('retry mode replays exactly the missed questions of the last run, in order', () => {
    const s = createSession({ mode: 'retry' }, { wrong: [], retry: ['fa24-010', 'fa24-002', 'gone'] }, NOW)
    expect(s?.questionIds).toEqual(['fa24-010', 'fa24-002'])
    expect(s?.label).toBe('Làm lại câu sai của bài')
    expect(isResumable('retry')).toBe(true)
  })

  it('teacher "all" set is shuffled, single sets are not', () => {
    const one = createSession({ mode: 'teacher', examId: 'thay-1' }, EMPTY_PROGRESS, NOW)
    expect(one?.questionIds[0]).toBe('thay1-c1-01')
    const all = createSession({ mode: 'teacher', examId: TEACHER_ALL_ID }, EMPTY_PROGRESS, NOW)
    expect(all?.questionIds).toHaveLength(381)
  })
})

describe('opening a quiz URL (reload safety)', () => {
  it('reload of a running mock resumes the same run with the same deadline', () => {
    const plan = planStart(params('mode=mock&n=5&min=60&resume=1'), V1, NOW)
    expect(plan.kind).toBe('play')
    if (plan.kind !== 'play') return
    expect(plan.fresh).toBe(false)
    expect(plan.session).toBe(V1.active.mock)
    expect(plan.session.answers).toEqual({ 'fa26-re-038': ['B'], 'fa26-c2-027': ['D'] })
    // 10 minutes after the v1 run started, 50 minutes are left
    expect(formatClock(remainingMs(plan.session.deadline ?? 0, plan.session.startedAt + 10 * 60_000))).toBe('50:00')
  })

  it('an exam started earlier asks to continue or restart', () => {
    const plan = planStart(params('mode=exam&exam=HCM202-SP24-FE'), V1, NOW)
    expect(plan.kind).toBe('prompt')
    if (plan.kind === 'prompt') expect(plan.saved.index).toBe(2)
  })

  it('a saved but untouched fixed set is reused without asking', () => {
    const untouched: ProgressState = {
      ...EMPTY_PROGRESS,
      active: { 'chapter:2': { ...V1.active['exam:HCM202-SP24-FE'], key: 'chapter:2', mode: 'chapter', answers: {} } },
    }
    const plan = planStart(params('mode=chapter&chapter=2'), untouched, NOW)
    expect(plan).toMatchObject({ kind: 'play', fresh: false })
  })

  it('a mock without resume=1 starts fresh (v1 behaviour)', () => {
    const plan = planStart(params('mode=mock&n=5&min=60'), V1, NOW)
    expect(plan).toMatchObject({ kind: 'play', fresh: true })
  })

  it('a finished run is never resumed', () => {
    const done: ProgressState = { ...V1, active: { mock: { ...V1.active.mock, finished: true } } }
    expect(planStart(params('mode=mock&n=5&min=60&resume=1'), done, NOW)).toMatchObject({ kind: 'play', fresh: true })
  })

  it('result=1 with the finished run still stored → shows that result', () => {
    const run = createSession({ mode: 'exam', examId: 'HCM202-SP24-FE' }, V1, NOW)
    if (!run) throw new Error('no session')
    const done = { ...V1, active: { ...V1.active, [run.key]: { ...run, finished: true } } }
    expect(planStart(params('mode=exam&exam=HCM202-SP24-FE&result=1'), done, NOW)).toMatchObject({ kind: 'result', session: { finished: true } })
  })

  it('result=1 without a stored finished run → starts over', () => {
    expect(planStart(params('mode=mock&n=5&min=60&result=1'), EMPTY_PROGRESS, NOW)).toMatchObject({ kind: 'play', fresh: true })
  })

  it('empty wrong list → empty notice', () => {
    expect(planStart(params('mode=wrong'), EMPTY_PROGRESS, NOW).kind).toBe('empty')
  })
})

describe('picking and flagging', () => {
  it('single answer replaces, multi answer toggles and stays sorted', () => {
    expect(toggleLetter(['A'], 'C', false)).toEqual(['C'])
    expect(toggleLetter(['C'], 'A', true)).toEqual(['A', 'C'])
    expect(toggleLetter(['A', 'C'], 'A', true)).toEqual(['C'])
  })

  it('flags toggle and work on v1 sessions that have no flag list', () => {
    const v1Session = V1.active['exam:HCM202-SP24-FE']
    expect(v1Session.flagged).toBeUndefined()
    const flagged = toggleFlag(v1Session, 'sp24-008')
    expect(flagged.flagged).toEqual(['sp24-008'])
    expect(toggleFlag(flagged, 'sp24-008').flagged).toEqual([])
  })
})

describe('studying one part of a list', () => {
  it('runs exactly one part, with its own key and label', () => {
    const exam = EXAM_BY_ID.get('HCM202-FA24-FE')
    if (!exam) throw new Error('fixture exam missing')
    const cfg = configFromParams(params('mode=exam&exam=HCM202-FA24-FE&part=2'))
    expect(cfg?.part).toBe(2)
    expect(sessionKey(cfg!)).toBe('exam:HCM202-FA24-FE:p2')
    const s = createSession(cfg!, EMPTY_PROGRESS, NOW)
    expect(s?.questionIds).toEqual(exam.questionIds.slice(20, 40))
    expect(s?.part).toBe(2)
    expect(s?.label).toBe('Đề FA24 · Phần 2')
  })

  it('shuffles a chapter part but keeps the same questions', () => {
    const cfg = configFromParams(params('mode=chapter&chapter=3&part=1'))!
    const a = createSession(cfg, EMPTY_PROGRESS, NOW)?.questionIds ?? []
    const b = createSession(cfg, EMPTY_PROGRESS, NOW)?.questionIds ?? []
    expect(a.length).toBeGreaterThan(0)
    expect(a.length).toBeLessThanOrEqual(20)
    expect([...a].sort()).toEqual([...b].sort())
  })

  it('ignores parts where a list has no fixed order, and finds nothing past the last part', () => {
    expect(configFromParams(params('mode=random&part=2'))?.part).toBeUndefined()
    expect(createSession(configFromParams(params('mode=teacher&exam=thay-2&part=9'))!, EMPTY_PROGRESS, NOW)).toBeNull()
  })
})

describe('PT mock (midterm progress test)', () => {
  it('draws 20 distinct teacher questions with a 20-minute deadline by default', () => {
    const cfg = configFromParams(params(`mode=mock&exam=${PT_EXAM_ID}`))
    expect(cfg).not.toBeNull()
    if (!cfg) return
    const s = createSession(cfg, EMPTY_PROGRESS, NOW)
    expect(s?.label).toBe('Thi thử PT')
    expect(s?.questionIds).toHaveLength(20)
    expect(new Set(s?.questionIds).size).toBe(20)
    expect(s?.questionIds.every((id) => isTeacherQuestion(QUESTION_BY_ID.get(id)!))).toBe(true)
    expect(s?.deadline).toBe(NOW + 20 * 60_000)
  })

  it('only uses the chosen sets', () => {
    const cfg = configFromParams(params(`mode=mock&exam=${PT_EXAM_ID}&sets=thay-2,bogus&n=10&min=15`))
    expect(cfg?.sets).toEqual(['thay-2'])
    const s = cfg && createSession(cfg, EMPTY_PROGRESS, NOW)
    const allowed = new Set(TEACHER_SET_BY_ID.get('thay-2')?.questionIds)
    expect(s?.questionIds).toHaveLength(10)
    expect(s?.questionIds.every((id) => allowed.has(id))).toBe(true)
    expect(s?.deadline).toBe(NOW + 15 * 60_000)
  })
})

describe('timeline runs', () => {
  it('play a timeline set in time order, split into parts that keep that order', () => {
    const set = TIMELINE_SET_BY_ID.get('all')
    expect(set && set.ids.length).toBeGreaterThan(40)
    const whole = createSession({ mode: 'timeline', examId: 'all' }, EMPTY_PROGRESS, NOW)
    expect(whole?.questionIds).toEqual(set?.ids)
    expect(whole?.key).toBe('timeline:all')
    expect(whole?.label).toBe('Mốc thời gian: Cả dòng thời gian')

    const part2 = createSession({ mode: 'timeline', examId: 'all', part: 2 }, EMPTY_PROGRESS, NOW)
    expect(part2?.key).toBe('timeline:all:p2')
    expect(part2?.questionIds).toEqual(partIds(set?.ids ?? [], 2))
    expect(isResumable('timeline')).toBe(true)
  })

  it('has nothing to play for an unknown set', () => {
    expect(createSession({ mode: 'timeline', examId: 'nope' }, EMPTY_PROGRESS, NOW)).toBeNull()
  })
})
