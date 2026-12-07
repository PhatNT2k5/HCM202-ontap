import { LazyMotion, MotionConfig, domAnimation } from 'motion/react'
import { Suspense, lazy, useEffect, type ReactNode } from 'react'
import { HomePage } from '../features/home/HomePage'
import { cn } from '../lib/cn'
import { onIdle } from '../lib/idle'
import { useRoute } from '../lib/router'
import { startAutoSync } from '../features/sync/sync'
import { BottomBar, IconRail } from './Navigation'
import { NoticeStrip } from './NoticeStrip'
import { redirectFor } from './nav'
import { PageBoundary } from './PageBoundary'

// Home ships in the entry chunk; every other page is its own chunk, fetched when idle
// after the first paint so moving around stays instant (and the service worker has them all).
const pageLoaders = {
  exams: () => import('../features/exams/ExamsPage'),
  chapters: () => import('../features/chapters/ChaptersPage'),
  teacher: () => import('../features/teacher/TeacherPage'),
  timeline: () => import('../features/timeline/TimelinePage'),
  quiz: () => import('../features/quiz/QuizPage'),
  setup: () => import('../features/setup/SetupPage'),
  stats: () => import('../features/stats/StatsPage'),
  sync: () => import('../features/sync/SyncPage'),
}
const ExamsPage = lazy(() => pageLoaders.exams().then((m) => ({ default: m.ExamsPage })))
const ChaptersPage = lazy(() => pageLoaders.chapters().then((m) => ({ default: m.ChaptersPage })))
const TeacherPage = lazy(() => pageLoaders.teacher().then((m) => ({ default: m.TeacherPage })))
const TimelinePage = lazy(() => pageLoaders.timeline().then((m) => ({ default: m.TimelinePage })))
const QuizPage = lazy(() => pageLoaders.quiz().then((m) => ({ default: m.QuizPage })))
const SetupPage = lazy(() => pageLoaders.setup().then((m) => ({ default: m.SetupPage })))
const StatsPage = lazy(() => pageLoaders.stats().then((m) => ({ default: m.StatsPage })))
const SyncPage = lazy(() => pageLoaders.sync().then((m) => ({ default: m.SyncPage })))

function prefetchPages(): () => void {
  return onIdle(() => {
    for (const load of Object.values(pageLoaders)) {
      load().catch((error: unknown) => console.warn('[app] prefetch failed', error))
    }
  })
}

function PageLoading() {
  return (
    <div aria-busy="true" className="grid min-h-[60dvh] place-items-center text-ink-muted">
      Đang tải…
    </div>
  )
}

export default function App() {
  const route = useRoute()
  const redirect = redirectFor(route.path)
  const query = route.params.toString()

  useEffect(() => {
    // replace, so "back" does not bounce through the old anchor
    if (redirect) window.location.replace(`#${redirect}`)
  }, [redirect])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [route.path, query])

  useEffect(prefetchPages, [])
  useEffect(startAutoSync, [])

  const inQuiz = route.path === '/quiz'
  let page: ReactNode
  switch (redirect ? '/' : route.path) {
    case '/exams':
      page = <ExamsPage />
      break
    case '/chapters':
      page = <ChaptersPage />
      break
    case '/teacher':
      page = <TeacherPage />
      break
    case '/timeline':
      page = <TimelinePage params={route.params} />
      break
    case '/quiz':
      page = <QuizPage params={route.params} />
      break
    case '/setup':
      page = <SetupPage params={route.params} />
      break
    case '/stats':
      page = <StatsPage />
      break
    case '/sync':
      page = <SyncPage />
      break
    default:
      page = <HomePage />
  }

  return (
    // `m` components + only the DOM animation features keep the motion chunk small
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <a
          href="#main"
          onClick={(e) => {
            // the hash router owns location.hash: move focus instead of navigating
            e.preventDefault()
            document.getElementById('main')?.focus()
          }}
          className="sr-only z-50 rounded-md bg-ink px-4 py-2 text-canvas focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Bỏ qua điều hướng
        </a>
        <IconRail />
        <div className={cn('flex min-h-dvh flex-col md:pl-[84px]', !inQuiz && 'max-md:pb-[calc(76px+env(safe-area-inset-bottom))]')}>
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            <PageBoundary key={route.path}>
              <Suspense fallback={<PageLoading />}>{page}</Suspense>
            </PageBoundary>
          </main>
          {!inQuiz && <NoticeStrip />}
        </div>
        {!inQuiz && <BottomBar />}
      </MotionConfig>
    </LazyMotion>
  )
}
