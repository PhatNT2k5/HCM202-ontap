// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { EXAMS, QUESTION_BY_ID, optionLetters } from '../../data/catalog'
import type { Letter } from '../../data/types'
import { LETTERS } from '../../data/types'
import { getProgress, resetProgress, saveSession } from '../progress/progressStore'
import { QuizPage } from './QuizPage'
import { createSession } from './session'

const EXAM = EXAMS[0]
const params = (query: string) => new URLSearchParams(query)

function questionAt(i: number) {
  const q = QUESTION_BY_ID.get(EXAM.questionIds[i])
  if (!q) throw new Error('missing question')
  return q
}

/** keyboard digit (1–4) of the right / a wrong option of question i */
function digit(i: number, right: boolean): string {
  const q = questionAt(i)
  const letter = right ? q.answer[0] : optionLetters(q).find((l) => !q.answer.includes(l))
  return String(LETTERS.indexOf(letter as Letter) + 1)
}

const press = (key: string) => fireEvent.keyDown(window, { key })

beforeEach(() => {
  resetProgress()
  window.location.hash = ''
})

describe('practice run', () => {
  it('grades a pick from the keyboard and records it', () => {
    render(<QuizPage params={params(`mode=exam&exam=${EXAM.id}`)} />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(EXAM.code)

    press(digit(0, false))
    expect(screen.getByRole('status').textContent).toContain('Chưa đúng')
    expect(getProgress().stats[questionAt(0).id]).toMatchObject({ attempts: 1, correct: 0 })
    expect(getProgress().wrong).toContain(questionAt(0).id)
    expect(screen.getAllByRole('button', { name: 'Câu 1, sai' }).length).toBeGreaterThan(0)

    press('Enter')
    press(digit(1, true))
    expect(screen.getByRole('status').textContent).toContain('Chính xác')
    expect(screen.getAllByRole('button', { name: 'Câu 2, đúng' }).length).toBeGreaterThan(0)
  })

  it('ignores picks once a question is graded', () => {
    render(<QuizPage params={params(`mode=exam&exam=${EXAM.id}`)} />)
    press(digit(0, true))
    press(digit(0, false))
    expect(getProgress().stats[questionAt(0).id].attempts).toBe(1)
  })

  it('flags a question with F and keeps it in the saved run', () => {
    render(<QuizPage params={params(`mode=exam&exam=${EXAM.id}`)} />)
    press('f')
    expect(screen.getByRole('button', { name: 'Đã đánh dấu' }).getAttribute('aria-pressed')).toBe('true')
    expect(getProgress().active[`exam:${EXAM.id}`].flagged).toEqual([questionAt(0).id])
  })

  it('offers a half-done run back and continues where it stopped', () => {
    const run = createSession({ mode: 'exam', examId: EXAM.id }, getProgress())
    if (!run) throw new Error('no run')
    saveSession({ ...run, index: 2, answers: { [run.questionIds[0]]: ['A'] } })

    render(<QuizPage params={params(`mode=exam&exam=${EXAM.id}`)} />)
    expect(screen.getByRole('heading', { name: 'Tiếp tục bài đang làm?' })).toBeTruthy()
    expect(screen.getByText(/dừng ở câu 3/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Tiếp tục/ }))
    expect(screen.getByLabelText(`Câu 3 trên ${EXAM.questionIds.length}`)).toBeTruthy()
  })
})

describe('mock exam', () => {
  const MOCK = `mode=mock&exam=${EXAM.id}&min=60`

  it('keeps right and wrong hidden until submit, and survives a reload', () => {
    const { unmount } = render(<QuizPage params={params(MOCK)} />)
    press('1')
    expect(screen.queryByRole('status')).toBeNull()
    const picked = screen.getAllByRole('radio').filter((r) => r.getAttribute('aria-checked') === 'true')
    expect(picked).toHaveLength(1)
    expect(Object.keys(getProgress().stats)).toHaveLength(0)

    // the run is stored as it goes, with an absolute deadline: a reload continues it
    const saved = getProgress().active.mock
    expect(Object.keys(saved.answers)).toHaveLength(1)
    unmount()
    render(<QuizPage params={params(`${MOCK}&resume=1`)} />)
    expect(screen.getAllByRole('radio').filter((r) => r.getAttribute('aria-checked') === 'true')).toHaveLength(1)
    expect(getProgress().active.mock.deadline).toBe(saved.deadline)
  })

  it('asks before submitting, then grades and records the run', () => {
    render(<QuizPage params={params(MOCK)} />)
    press('1')
    fireEvent.click(screen.getAllByRole('button', { name: 'Nộp bài' })[0])
    const dialog = screen.getByRole('dialog', { name: 'Nộp bài?' })
    expect(within(dialog).getByText(/Còn \d+ câu chưa chọn sẽ tính là sai/)).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Nộp bài' }))
    expect(screen.getAllByText('Điểm bài làm').length).toBeGreaterThan(0)
    const progress = getProgress()
    expect(progress.sessions[0]).toMatchObject({ mode: 'mock', examId: EXAM.id, answered: 1 })
    expect(Object.keys(progress.stats)).toHaveLength(1)
    expect(progress.active.mock.finished).toBe(true)
    expect(window.location.hash).toContain('result=1')
  })

  it('submits by itself when time is already up', () => {
    const run = createSession({ mode: 'mock', examId: EXAM.id, minutes: 60 }, getProgress(), Date.now() - 61 * 60_000)
    if (!run) throw new Error('no run')
    saveSession(run)
    act(() => {
      render(<QuizPage params={params(`${MOCK}&resume=1`)} />)
    })
    expect(screen.getByText(/hết giờ, bài tự nộp/)).toBeTruthy()
    expect(getProgress().sessions[0]).toMatchObject({ mode: 'mock', answered: 0 })
  })
})

describe('result', () => {
  it('retries only the missed questions', () => {
    render(<QuizPage params={params(`mode=exam&exam=${EXAM.id}`)} />)
    press(digit(0, false))
    fireEvent.click(screen.getByRole('button', { name: 'Kết thúc và xem kết quả' }))

    const total = new Set(EXAM.questionIds).size
    const retry = screen.getByRole('button', { name: `Làm lại ${total} câu sai` })
    fireEvent.click(retry)
    expect(getProgress().retry?.[0]).toBe(questionAt(0).id)
    expect(getProgress().retry).toHaveLength(total)
    expect(window.location.hash).toBe('#/quiz?mode=retry')
  })

  it('shows the stored result again after a reload', () => {
    const { unmount } = render(<QuizPage params={params(`mode=exam&exam=${EXAM.id}`)} />)
    press(digit(0, true))
    fireEvent.click(screen.getByRole('button', { name: 'Kết thúc và xem kết quả' }))
    unmount()
    render(<QuizPage params={params(`mode=exam&exam=${EXAM.id}&result=1`)} />)
    expect(screen.getAllByText('Điểm bài làm').length).toBeGreaterThan(0)
    expect(screen.getByText(`1/${EXAM.questionIds.length}`)).toBeTruthy()
  })
})
