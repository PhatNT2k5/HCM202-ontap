import { Download, Wifi } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { QUESTIONS, assetUrl } from '../../data/catalog'
import { Button } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { ProgressBar } from '../../design/components/ProgressBar'
import { SectionHeading } from '../../design/components/SectionHeading'
import { useInstall } from './useInstall'
import { cacheAllImages, countCachedImages, usePwa } from './pwa'

type Status = 'idle' | 'running' | 'done' | 'error'

/** Install the app and pre-download every original screenshot for fully offline study. */
export function OfflineCard() {
  const pwa = usePwa()
  const install = useInstall()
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
    <Card className="p-5 sm:p-6">
      <SectionHeading tone="good" icon={<Wifi />} className="mb-4">
        App và dùng offline
      </SectionHeading>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 text-[15px]">
          <p className="text-ink-muted">
            {pwa.standalone
              ? 'Bạn đang dùng bản app đã cài. Câu hỏi và giao diện luôn có sẵn offline.'
              : 'Cài HCM202 thành app trên laptop hoặc tablet để mở nhanh từ màn hình chính và ôn khi không có mạng.'}
          </p>
          {install.available && (
            <Button variant="soft" size="sm" icon={<Download />} onClick={() => void install.start()}>
              Cài app
            </Button>
          )}
        </div>
        {supported ? (
          <div className="space-y-3 text-[15px]">
            <p>
              Ảnh gốc của câu hỏi: <b>{cached}</b>/{urls.length} đã lưu trên máy
              {failed > 0 && <span className="text-ink-muted">, {failed} ảnh lỗi, bấm lại để thử tiếp</span>}
            </p>
            <ProgressBar value={cached} max={urls.length} label="Ảnh gốc đã lưu offline" />
            <Button variant="soft" size="sm" icon={<Download />} onClick={() => void run()} disabled={status === 'running' || complete}>
              {complete ? 'Đã lưu đủ ảnh' : status === 'running' ? 'Đang tải…' : 'Tải toàn bộ ảnh gốc (~34 MB)'}
            </Button>
            {status === 'error' && <p className="text-bad">Không tải được ảnh. Kiểm tra kết nối mạng rồi bấm lại.</p>}
          </div>
        ) : (
          <p className="text-ink-muted">Trình duyệt này không hỗ trợ lưu ảnh offline.</p>
        )}
      </div>
      {install.guide}
    </Card>
  )
}
