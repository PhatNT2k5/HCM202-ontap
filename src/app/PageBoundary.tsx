import { RotateCw } from 'lucide-react'
import { Component, type ReactNode } from 'react'
import { buttonClass } from '../design/components/buttonClass'

interface Props {
  children: ReactNode
}

/**
 * Pages load as separate chunks. If one cannot be fetched (offline before the app was
 * cached, or an old tab after a new deploy) show a way out instead of a blank screen.
 * A class, because React only catches render errors in class components.
 */
export class PageBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error('[app] page failed to load', error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="mx-auto grid min-h-[60dvh] max-w-md place-items-center px-4 text-center">
        <div>
          <h1 className="font-display text-2xl font-semibold">Không mở được trang này</h1>
          <p className="mt-2 text-ink-muted">Có thể mạng đang tắt hoặc app vừa có bản mới. Tải lại trang để thử tiếp; tiến độ của bạn vẫn được giữ.</p>
          <button type="button" onClick={() => window.location.reload()} className={buttonClass('solid', 'md', 'mt-5')}>
            <RotateCw /> Tải lại trang
          </button>
        </div>
      </div>
    )
  }
}
