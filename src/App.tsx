import { useEffect } from 'react'
import { Cat, Decor } from './components/art'
import { ArrowRight, Chart, Home, Moon, Sun, Undo, Volume3, VolumeX } from './components/icons'
import { EXAMS, QUESTIONS, assetUrl } from './data/catalog'
import { HomePage } from './features/home/HomePage'
import { useProgress } from './features/progress/progressStore'
import { QuizPage } from './features/quiz/QuizPage'
import { SetupPage } from './features/setup/SetupPage'
import { StatsPage } from './features/stats/StatsPage'
import { initSound, toggleSfx, useSoundSettings } from './features/sound/sound'
import { useTheme } from './features/theme/theme'
import { href, useRoute } from './lib/router'

function Header() {
  const { theme, toggle } = useTheme()
  const { sfx } = useSoundSettings()
  const { path } = useRoute()
  const progress = useProgress()
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a className="brand" href={href('/')} aria-label="HCM202 Ôn thi — trang chủ">
          <img src={assetUrl('art/logo.webp')} alt="" />
          <span>
            <span className="brand__name">HCM202</span>
            <br />
            <span className="brand__sub">Ôn thi trắc nghiệm</span>
          </span>
        </a>
        <nav className="nav" aria-label="Điều hướng chính">
          <a href={href('/')} aria-current={path === '/' ? 'page' : undefined}>
            <Home width={18} height={18} /> <span className="nav__label">Trang chủ</span>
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
          className="btn btn--sm btn--ghost icon-btn"
          onClick={toggleSfx}
          aria-pressed={sfx}
          data-silent="1"
          aria-label={sfx ? 'Tắt âm thanh' : 'Bật âm thanh'}
          title={sfx ? 'Tắt âm thanh' : 'Bật âm thanh'}
        >
          {sfx ? <Volume3 /> : <VolumeX />}
        </button>
        <button
          type="button"
          className="btn btn--sm btn--ghost icon-btn"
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
  const progress = useProgress()
  return (
    <footer className="footer">
      <div className="container">
        <Decor
          items={[
            { name: 'sparkle', top: '-20px', left: '30%', size: 18, anim: 'twinkle' },
            { name: 'mushroom-2', top: '-34px', right: '6%', size: 30, wide: true },
          ]}
        />
        <div className="card card--tint cta">
          <Cat mood="mailbox" />
          <div>
            <span className="tag">Hộp thư câu sai</span>
            <h2 style={{ margin: '10px 0 6px' }}>
              {progress.wrong.length ? `${progress.wrong.length} câu đang chờ bạn` : 'Hộp thư đang trống'}
            </h2>
            <p className="muted" style={{ fontSize: 13 }}>
              Mỗi câu trả lời sai được gửi vào đây. Làm đúng lại thì câu đó sẽ tự rời hộp thư.
            </p>
          </div>
          <a className="btn" href={href('/quiz', { mode: 'wrong' })}>
            Ôn câu sai <ArrowRight />
          </a>
        </div>
        <div className="footer__bottom">
          <span>
            HCM202 · {QUESTIONS.length} câu · {EXAMS.length} đề FE · dữ liệu lưu cục bộ trên trình duyệt
          </span>
          <span>Đáp án tổng hợp từ cộng đồng — luôn đối chiếu ảnh gốc & giáo trình.</span>
        </div>
      </div>
    </footer>
  )
}

export default function App() {
  const route = useRoute()

  useEffect(() => initSound(), [])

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
    </>
  )
}
