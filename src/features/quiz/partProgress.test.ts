import { describe, expect, it } from 'vitest'
import type { ProgressState, QuestionStat, SavedSession } from '../progress/store'
import { listPlan, partStates, type ListRef } from './partProgress'

// 52 questions → parts of 18 / 17 / 17, like "Giải Mã Bức Tranh"
const ids = Array.from({ length: 52 }, (_, i) => `q${i + 1}`)
const list: ListRef = { mode: 'teacher', examId: 'thay-1' }
const words = { start: 'Làm bộ này', again: 'Ôn lại cả bộ', unit: 'bộ' }

const stat = (lastCorrect: boolean): QuestionStat => ({ attempts: 1, correct: lastCorrect ? 1 : 0, lastCorrect, lastAt: 1 })
const answered = (from: number, to: number, lastCorrect = true) =>
  Object.fromEntries(ids.slice(from - 1, to).map((id) => [id, stat(lastCorrect)]))

function run(key: string, over: Partial<SavedSession>): SavedSession {
  return { key, mode: 'teacher', label: 'x', examId: 'thay-1', questionIds: ids.slice(0, 18), answers: {}, index: 0, startedAt: 1, finished: false, ...over }
}

const progress = (stats: ProgressState['stats'], active: ProgressState['active'] = {}) => ({ stats, active })

describe('partStates', () => {
  it('marks a part done only when every question is answered right', () => {
    const states = partStates(list, ids, progress({ ...answered(1, 18), ...answered(19, 35), q20: stat(false) }))
    expect(states.map((s) => s.done)).toEqual([true, false, false])
  })

  it('keeps a part run that is in round 2 even before any answer', () => {
    const r2 = run('teacher:thay-1:p1', { part: 1, round: 2, questionIds: ['q3', 'q7'] })
    const [first] = partStates(list, ids, progress({}, { 'teacher:thay-1:p1': r2 }))
    expect(first.saved).toBe(r2)
    expect(first.round).toBe(2)
  })
})

describe('listPlan', () => {
  it('starts with part 1 and offers the whole set as the other way in', () => {
    const plan = listPlan(list, ids, progress({}), words)
    expect(plan.main).toEqual({ href: '#/quiz?mode=teacher&exam=thay-1&part=1', label: 'Học Phần 1/3', resumes: false })
    expect(plan.whole?.label).toBe('Làm cả 52 câu một lượt')
    expect(plan).toMatchObject({ partsDone: 0, partCount: 3 })
  })

  it('moves on to the first part not done, even with a whole-set run half done', () => {
    const whole = run('teacher:thay-1', { questionIds: ids, answers: { q1: ['A'], q2: ['A'], q3: ['A'], q4: ['A'], q5: ['A'], q6: ['A'] } })
    const plan = listPlan(list, ids, progress(answered(1, 18), { 'teacher:thay-1': whole }), words)
    expect(plan.main).toMatchObject({ label: 'Học tiếp Phần 2/3', resumes: false })
    expect(plan.main.href).toContain('part=2')
    expect(plan.whole).toMatchObject({ label: 'Làm tiếp lượt cả bộ 6/52', resumes: true })
    expect(plan.partsDone).toBe(1)
  })

  it('resumes the next part when it has a run going', () => {
    const p2 = run('teacher:thay-1:p2', { part: 2, questionIds: ids.slice(18, 35), answers: { q19: ['A'] } })
    const plan = listPlan(list, ids, progress(answered(1, 18), { 'teacher:thay-1:p2': p2 }), words)
    expect(plan.main).toEqual({ href: '#/quiz?mode=teacher&exam=thay-1&part=2&resume=1', label: 'Làm tiếp Phần 2 · 1/17', resumes: true })
  })

  it('goes back to the whole set once every part is done', () => {
    const plan = listPlan(list, ids, progress(answered(1, 52)), words)
    expect(plan.main).toMatchObject({ label: 'Ôn lại cả bộ', href: '#/quiz?mode=teacher&exam=thay-1' })
    expect(plan.whole).toBeNull()
    expect(plan.partsDone).toBe(3)
  })

  it('is a single run for a list too short to cut', () => {
    const plan = listPlan(list, ids.slice(0, 12), progress({}), words)
    expect(plan).toMatchObject({ main: { label: 'Làm bộ này' }, whole: null, partCount: 0 })
  })
})
