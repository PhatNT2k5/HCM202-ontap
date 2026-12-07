import type { Route } from '../lib/router'
import { href } from '../lib/router'

export type NavId = 'home' | 'exams' | 'chapters' | 'teacher' | 'timeline' | 'mock' | 'random' | 'wrong' | 'stats' | 'sync'

export interface NavItem {
  id: NavId
  label: string
  href: string
}

export const NAV: Record<NavId, NavItem> = {
  home: { id: 'home', label: 'Tổng quan', href: href('/') },
  exams: { id: 'exams', label: 'Đề thi', href: href('/exams') },
  chapters: { id: 'chapters', label: 'Chương', href: href('/chapters') },
  teacher: { id: 'teacher', label: 'Đề của thầy', href: href('/teacher') },
  timeline: { id: 'timeline', label: 'Mốc thời gian', href: href('/timeline') },
  mock: { id: 'mock', label: 'Thi thử', href: href('/setup', { mode: 'mock' }) },
  random: { id: 'random', label: 'Trộn câu', href: href('/setup', { mode: 'random' }) },
  wrong: { id: 'wrong', label: 'Câu sai', href: href('/quiz', { mode: 'wrong' }) },
  stats: { id: 'stats', label: 'Thống kê', href: href('/stats') },
  sync: { id: 'sync', label: 'Đồng bộ', href: href('/sync') },
}

const BY_QUIZ_MODE: Record<string, NavId> = {
  exam: 'exams',
  chapter: 'chapters',
  teacher: 'teacher',
  mock: 'mock',
  random: 'random',
  wrong: 'wrong',
  retry: 'wrong',
}

/** Which navigation item a route belongs to (a quiz highlights the list it came from). */
export function activeNav({ path, params }: Route): NavId | null {
  switch (path) {
    case '/':
      return 'home'
    case '/exams':
      return 'exams'
    case '/chapters':
      return 'chapters'
    case '/teacher':
      return 'teacher'
    case '/timeline':
      return 'timeline'
    case '/stats':
      return 'stats'
    case '/sync':
      return 'sync'
    case '/quiz':
    case '/setup':
      return BY_QUIZ_MODE[params.get('mode') ?? ''] ?? null
    default:
      return null
  }
}

/** v1 used in-page anchors (#exams, #teacher…); they now have pages of their own. */
const LEGACY_ANCHORS: Record<string, string> = {
  exams: '/exams',
  chapters: '/chapters',
  teacher: '/teacher',
  modes: '/',
  main: '/',
}

export const KNOWN_PATHS = new Set(['/', '/exams', '/chapters', '/teacher', '/timeline', '/quiz', '/setup', '/stats', '/sync'])

/** The path a hash should be replaced with, or null when it is fine as it is. */
export function redirectFor(path: string): string | null {
  if (KNOWN_PATHS.has(path)) return null
  return LEGACY_ANCHORS[path] ?? '/'
}
