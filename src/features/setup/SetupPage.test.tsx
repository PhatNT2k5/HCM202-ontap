// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { QUESTIONS } from '../../data/catalog'
import { recordAnswer, resetProgress, getProgress } from '../progress/progressStore'
import { StatsPage } from '../stats/StatsPage'
import { clampInt } from '../../lib/numbers'
import { SetupPage } from './SetupPage'

beforeEach(() => {
  resetProgress()
  window.location.hash = ''
})

describe('clampInt', () => {
  it('keeps numbers in range and falls back on junk', () => {
    expect(clampInt('500', 5, 100, 60)).toBe(100)
    expect(clampInt('2', 5, 100, 60)).toBe(5)
    expect(clampInt('abc', 5, 100, 60)).toBe(60)
    expect(clampInt('', 5, 100, 60)).toBe(60)
  })
})

describe('random setup', () => {
  it('counts the pool from the chosen chapters and starts the run', () => {
    render(<SetupPage params={new URLSearchParams('mode=random')} />)
    expect(screen.getByText(String(QUESTIONS.length))).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Chương I' }))
    const withoutI = QUESTIONS.filter((q) => q.chapter !== 1).length
    expect(screen.getByText(String(withoutI))).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '30' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu 30 câu' }))
    expect(window.location.hash).toBe('#/quiz?mode=random&n=30&ch=2%2C3%2C4%2C5%2C6')
  })
})

describe('mock setup', () => {
  it('starts a timed run with the chosen length', () => {
    render(<SetupPage params={new URLSearchParams('mode=mock')} />)
    fireEvent.change(screen.getByLabelText('Số phút'), { target: { value: '45' } })
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu thi' }))
    expect(window.location.hash).toBe('#/quiz?mode=mock&n=60&min=45')
  })
})

describe('PT setup', () => {
  it('starts a 20-question, 20-minute run from the chosen teacher sets', () => {
    render(<SetupPage params={new URLSearchParams('mode=mock&kind=pt')} />)
    fireEvent.click(screen.getByRole('button', { name: /Trúc Xanh/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu thi PT' }))
    expect(window.location.hash).toBe('#/quiz?mode=mock&exam=pt&sets=thay-1%2Cthay-2%2Cthay-3%2Cthay-4%2Cthay-5%2Cthay-7%2Cthay-8&n=20&min=20')
  })
})

describe('stats', () => {
  it('erases progress only after confirming', () => {
    recordAnswer(QUESTIONS[0].id, false)
    render(<StatsPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Xóa dữ liệu' }))
    fireEvent.click(screen.getByRole('button', { name: 'Hủy' }))
    expect(getProgress().wrong).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Xóa dữ liệu' }))
    fireEvent.click(screen.getByRole('button', { name: 'Xóa hết' }))
    expect(getProgress().wrong).toHaveLength(0)
    expect(screen.getByText('Chưa có dữ liệu')).toBeTruthy()
  })
})
