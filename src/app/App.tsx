import { MotionConfig } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import { ChaptersPage } from '../features/chapters/ChaptersPage'
import { ExamsPage } from '../features/exams/ExamsPage'
import { HomePage } from '../features/home/HomePage'
import { QuizPage } from '../features/quiz/QuizPage'
import { SetupPage } from '../features/setup/SetupPage'
import { StatsPage } from '../features/stats/StatsPage'
import { TeacherPage } from '../features/teacher/TeacherPage'
import { cn } from '../lib/cn'
import { useRoute } from '../lib/router'
import { BottomBar, IconRail } from './Navigation'
import { NoticeStrip } from './NoticeStrip'
import { redirectFor } from './nav'

/** v1 screens keep their own stylesheet until they are rebuilt (scoped by `.legacy`). */
function Legacy({ children }: { children: ReactNode }) {
  return <div className="legacy">{children}</div>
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
    case '/quiz':
      page = (
        <Legacy>
          <QuizPage params={route.params} />
        </Legacy>
      )
      break
    case '/setup':
      page = (
        <Legacy>
          <SetupPage params={route.params} />
        </Legacy>
      )
      break
    case '/stats':
      page = (
        <Legacy>
          <StatsPage />
        </Legacy>
      )
      break
    default:
      page = <HomePage />
  }

  return (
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
          {page}
        </main>
        {!inQuiz && <NoticeStrip />}
      </div>
      {!inQuiz && <BottomBar />}
    </MotionConfig>
  )
}
