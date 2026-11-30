import { useEffect, useMemo, useState } from 'react'
import { Download, Wifi } from '../../components/icons'
import { Panel } from '../../components/Panel'
import { ProgressBar } from '../../components/ProgressBar'
import { QUESTIONS, assetUrl } from '../../data/catalog'
import { InstallButton } from './InstallApp'
import { cacheAllImages, countCachedImages, usePwa } from './pwa'

type Status = 'idle' | 'running' | 'done' | 'error'

/** Lets the user pre-download every original screenshot for fully offline study. */
export function OfflineCard() {
  const pwa = usePwa()
  const urls = useMemo(() => [...new Set(QUESTIONS.flatMap((q) => q.sources.map((s) => assetUrl(s.image))))], [])
  const [cached, setCached] = useState(0)
  const [failed, setFailed] = useState(0)
  const [status, setStatus] = useState<Status>('idle')
  const supported = typeof window !== 'undefined' && 'caches' in window && 'serviceWorker' in navigator

  useEffect(() => {
    if (!supported) return
    let alive = true
    void countCachedImages(urls).then((n) => alive && setCached(n))
    return () => {
      alive = false
    }
  }, [urls, supported])

  const run = async () => {
    setStatus('running')
    setFailed(0)
    try {
      await cacheAllImages(urls, (done, bad) => {
        setCached(done)
        setFailed(bad)
      })
      setStatus('done')
    } catch (error) {
      console.warn('[offline] download failed', error)
      setStatus('error')
    }
  }

  const complete = cached >= urls.length

  return (
    <Panel title="App & dùng offline" icon={<Wifi />}>
      <div className="offline">
        <div>
          <p>
            {pwa.standalone
              ? 'Bạn đang dùng bản app đã cài. Câu hỏi và giao diện luôn có sẵn offline.'
              : 'Cài HCM202 thành app trên laptop hoặc tablet để mở nhanh từ màn hình chính và ôn khi không có mạng.'}
          </p>
          {!pwa.standalone && <InstallButton className="btn btn--sm" />}
        </div>
        {supported ? (
          <div>
            <p>
              Ảnh gốc của câu hỏi: <b>{cached}</b>/{urls.length} đã lưu trên máy
              {failed > 0 && <span className="muted">, {failed} ảnh lỗi, bấm lại để thử tiếp</span>}
            </p>
            <ProgressBar value={cached} max={urls.length} label="Ảnh gốc đã lưu offline" />
            <button
              type="button"
              className="btn btn--sm"
              onClick={() => void run()}
              disabled={status === 'running' || complete}
            >
              <Download />
              {complete ? 'Đã lưu đủ ảnh' : status === 'running' ? 'Đang tải…' : 'Tải toàn bộ ảnh gốc (~34 MB)'}
            </button>
            {status === 'error' && <p className="muted">Không tải được ảnh. Kiểm tra kết nối mạng rồi bấm lại.</p>}
          </div>
        ) : (
          <p className="muted">Trình duyệt này không hỗ trợ lưu ảnh offline.</p>
        )}
      </div>
    </Panel>
  )
}
