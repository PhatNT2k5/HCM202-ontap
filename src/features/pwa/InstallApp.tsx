import { useEffect, useState } from 'react'
import { Cat } from '../../components/art'
import { Close, Download, Laptop, Reload, Share, Tablet, Wifi } from '../../components/icons'
import { PixelWindow } from '../../components/PixelWindow'
import { applyUpdate, dismissOfflineReady, dismissUpdate, promptInstall, usePwa } from './pwa'

/** "Cài app" button: native prompt when the browser offers one, otherwise a how-to guide. */
export function InstallButton({ className = 'btn btn--ghost' }: { className?: string }) {
  const pwa = usePwa()
  const [guide, setGuide] = useState(false)
  if (pwa.standalone) return null

  const onClick = async () => {
    const prompted = await promptInstall()
    if (!prompted) setGuide(true)
  }

  return (
    <>
      <button type="button" className={className} onClick={onClick}>
        <Download /> Cài app
      </button>
      {guide && <InstallGuide platform={pwa.platform} onClose={() => setGuide(false)} />}
    </>
  )
}

function InstallGuide({ platform, onClose }: { platform: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Hướng dẫn cài app" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(620px, 100%)' }}>
        <PixelWindow title="Cài HCM202 thành app" icon={<Download />} onClose={onClose}>
          <div className="install">
            <div className="install__cat">
              <Cat mood="read" />
            </div>
            <div className="install__steps">
              <section className={platform === 'ios' ? 'install__hl' : ''}>
                <h3>
                  <Tablet /> iPad / iPhone (Safari)
                </h3>
                <ol>
                  <li>
                    Mở trang bằng <b>Safari</b>, bấm nút <Share className="inline-ico" /> <b>Chia sẻ</b>.
                  </li>
                  <li>
                    Chọn <b>Thêm vào MH chính</b> (Add to Home Screen) → <b>Thêm</b>.
                  </li>
                </ol>
              </section>
              <section>
                <h3>
                  <Tablet /> Tablet Android (Chrome)
                </h3>
                <ol>
                  <li>
                    Bấm menu <b>⋮</b> → <b>Cài đặt ứng dụng</b> (hoặc <b>Thêm vào màn hình chính</b>).
                  </li>
                </ol>
              </section>
              <section className={platform === 'manual' ? 'install__hl' : ''}>
                <h3>
                  <Laptop /> Laptop (Chrome / Edge)
                </h3>
                <ol>
                  <li>
                    Bấm biểu tượng <b>cài đặt</b> ở cuối thanh địa chỉ, hoặc menu <b>⋮ / …</b> → <b>Ứng dụng</b> →{' '}
                    <b>Cài đặt trang này dưới dạng ứng dụng</b>.
                  </li>
                  <li>App mở trong cửa sổ riêng, có icon ở Start menu / Dock.</li>
                </ol>
              </section>
              <p className="muted" style={{ fontSize: 12 }}>
                <Wifi className="inline-ico" /> Sau khi cài, app vẫn chạy khi mất mạng. Tiến độ lưu riêng trên từng máy.
              </p>
            </div>
          </div>
        </PixelWindow>
      </div>
    </div>
  )
}

/** Bottom toast for "new version available" and "ready offline". */
export function PwaToast() {
  const pwa = usePwa()

  // the offline notice is informational: let it go away by itself
  useEffect(() => {
    if (!pwa.offlineReady) return
    const timer = window.setTimeout(dismissOfflineReady, 5000)
    return () => window.clearTimeout(timer)
  }, [pwa.offlineReady])

  if (pwa.needRefresh) {
    return (
      <div className="toast" role="status">
        <Reload />
        <span>Có phiên bản mới của app.</span>
        <button type="button" className="btn btn--sm" onClick={() => void applyUpdate()}>
          Cập nhật
        </button>
        <button type="button" className="btn btn--sm btn--ghost icon-btn" onClick={dismissUpdate} aria-label="Để sau">
          <Close />
        </button>
      </div>
    )
  }
  if (pwa.offlineReady) {
    return (
      <div className="toast" role="status">
        <Wifi />
        <span>App đã sẵn sàng dùng offline.</span>
        <button type="button" className="btn btn--sm btn--ghost icon-btn" onClick={dismissOfflineReady} aria-label="Đóng">
          <Close />
        </button>
      </div>
    )
  }
  return null
}
