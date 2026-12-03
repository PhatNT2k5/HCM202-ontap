import { useEffect } from 'react'
import { BookOpen, Chart, Home, Moon, Sun, Undo, Volume3, VolumeX } from './components/icons'
import { EXAMS, QUESTIONS, assetUrl } from './data/catalog'
import { HomePage } from './features/home/HomePage'
import { useProgress } from './features/progress/progressStore'
import { PwaToast } from './features/pwa/InstallApp'
import { QuizPage } from './features/quiz/QuizPage'
import { SetupPage } from './features/setup/SetupPage'
import { StatsPage } from './features/stats/StatsPage'
import { toggleSound, useSoundEnabled } from './features/sound/sound'
import { useTheme } from './features/theme/theme'
import { href, useRoute } from './lib/router'

function Header() {
  const { theme, toggle } = useTheme()
  const sfx = useSoundEnabled()
  const { path } = useRoute()
  const progress = useProgress()
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a className="brand" href={href('/')} aria-label="HCM202 Ôn thi — trang chủ">
          <img src={assetUrl('art/mark.png')} alt="" />
          <span className="brand__text">
            <span className="brand__name">HCM202</span>
            <span className="brand__sub">Ôn thi trắc nghiệm</span>
          </span>
        </a>
        <nav className="nav" aria-label="Điều hướng chính">
          <a href={href('/')} aria-current={path === '/' ? 'page' : undefined}>
            <Home width={18} height={18} /> <span className="nav__label">Trang chủ</span>
          </a>
          <a href="#teacher">
            <BookOpen width={18} height={18} /> <span className="nav__label">Đề của thầy</span>
          </a>
          <a href={href('/quiz', { mode: 'wrong' })}>
            <Undo width={18} height={18} /> <span className="nav__label">Câu sai</span>
            {progress.wrong.length > 0 && <span className="badge">{progress.wrong.length}</span>}
          </a>
          <a href={href('/stats')} aria-current={path === '/stats' ? 'page' : undefined}>
            <Chart width={18} height={18} /> <span className="nav__label">Thống kê</span>
          </a>
        </nav>
        <button
          type="button"
          className="icon-btn"
          onClick={toggleSound}
          aria-pressed={sfx}
          aria-label={sfx ? 'Tắt âm thanh' : 'Bật âm thanh'}
          title={sfx ? 'Tắt âm thanh' : 'Bật âm thanh'}
        >
          {sfx ? <Volume3 /> : <VolumeX />}
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={toggle}
          aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
        >
          {theme === 'dark' ? <Sun /> : <Moon />}
        </button>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <span>
          HCM202 Ôn thi: {QUESTIONS.length} câu từ {EXAMS.length} đề FE. Tiến độ chỉ lưu trên trình duyệt này.
        </span>
        <span>Đáp án tổng hợp từ cộng đồng, nên đối chiếu ảnh gốc và giáo trình khi thấy nghi ngờ.</span>
      </div>
    </footer>
  )
}

export default function App() {
  const route = useRoute()

  // "#modes"-style anchors: show home and scroll to the section
  const anchor = route.path.startsWith('/') ? null : route.path
  const query = route.params.toString()
  useEffect(() => {
    if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else window.scrollTo({ top: 0 })
  }, [anchor, route.path, query])

  let page
  if (anchor || route.path === '/') page = <HomePage />
  else if (route.path === '/quiz') page = <QuizPage params={route.params} />
  else if (route.path === '/setup') page = <SetupPage params={route.params} />
  else if (route.path === '/stats') page = <StatsPage />
  else page = <HomePage />

  return (
    <>
      <a className="sr-only" href="#main">
        Bỏ qua điều hướng
      </a>
      <Header />
      <main id="main">{page}</main>
      {route.path !== '/quiz' && <Footer />}
      <PwaToast />
    </>
  )
}
