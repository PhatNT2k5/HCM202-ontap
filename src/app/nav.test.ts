import { describe, expect, it } from 'vitest'
import { activeNav, redirectFor } from './nav'

const route = (path: string, query = '') => ({ path, params: new URLSearchParams(query) })

describe('activeNav', () => {
  it.each([
    ['/', '', 'home'],
    ['/exams', '', 'exams'],
    ['/quiz', 'mode=exam&exam=SP24', 'exams'],
    ['/quiz', 'mode=mock&exam=SP24&min=60', 'mock'],
    ['/setup', 'mode=mock', 'mock'],
    ['/setup', 'mode=random', 'random'],
    ['/quiz', 'mode=chapter&chapter=3', 'chapters'],
    ['/quiz', 'mode=teacher&exam=thay-all', 'teacher'],
    ['/quiz', 'mode=retry', 'wrong'],
    ['/timeline', '', 'timeline'],
    ['/stats', '', 'stats'],
    ['/sync', '', 'sync'],
  ])('%s?%s → %s', (path, query, id) => {
    expect(activeNav(route(path, query))).toBe(id)
  })

  it('has no active item for an unknown quiz mode', () => {
    expect(activeNav(route('/quiz', 'mode=nope'))).toBeNull()
  })
})

describe('redirectFor', () => {
  it('keeps known pages', () => {
    expect(redirectFor('/quiz')).toBeNull()
    expect(redirectFor('/')).toBeNull()
  })

  it('maps v1 anchors to the new pages', () => {
    expect(redirectFor('exams')).toBe('/exams')
    expect(redirectFor('teacher')).toBe('/teacher')
    expect(redirectFor('modes')).toBe('/')
  })

  it('sends anything else home', () => {
    expect(redirectFor('/nowhere')).toBe('/')
  })
})
