import { Laptop, Share, Tablet, Wifi } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Dialog } from '../../design/components/Dialog'
import { cn } from '../../lib/cn'
import { promptInstall, usePwa, type InstallPlatform } from './pwa'

/** "Cài app": the browser's own prompt when it has one, otherwise the how-to dialog. */
export function useInstall(): { available: boolean; start: () => Promise<void>; guide: ReactNode } {
  const pwa = usePwa()
  const [open, setOpen] = useState(false)
  const start = async () => {
    const prompted = await promptInstall()
    if (!prompted) setOpen(true)
  }
  return {
    available: !pwa.standalone,
    start,
    guide: <InstallGuide open={open} platform={pwa.platform} onClose={() => setOpen(false)} />,
  }
}

function Step({ icon, title, highlight, children }: { icon: ReactNode; title: string; highlight: boolean; children: ReactNode }) {
  return (
    <section className={cn('rounded-md border p-4', highlight ? 'border-accent-ink bg-accent-soft' : 'border-line')}>
      <h3 className="mb-2 flex items-center gap-2 text-[15px] font-semibold [&_svg]:size-4.5">
        {icon} {title}
      </h3>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-ink-muted">{children}</ol>
    </section>
  )
}

function InstallGuide({ open, platform, onClose }: { open: boolean; platform: InstallPlatform; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Cài HCM202 thành app" placement="sheet">
      <div className="space-y-3">
        <Step icon={<Tablet />} title="iPad / iPhone (Safari)" highlight={platform === 'ios'}>
          <li>
            Mở trang bằng <b className="text-ink">Safari</b>, bấm <Share className="inline size-4 align-[-3px]" aria-label="Chia sẻ" />{' '}
            <b className="text-ink">Chia sẻ</b>.
          </li>
          <li>
            Chọn <b className="text-ink">Thêm vào MH chính</b> (Add to Home Screen) → <b className="text-ink">Thêm</b>.
          </li>
        </Step>
        <Step icon={<Tablet />} title="Tablet Android (Chrome)" highlight={false}>
          <li>
            Bấm menu <b className="text-ink">⋮</b> → <b className="text-ink">Cài đặt ứng dụng</b> (hoặc{' '}
            <b className="text-ink">Thêm vào màn hình chính</b>).
          </li>
        </Step>
        <Step icon={<Laptop />} title="Laptop (Chrome / Edge)" highlight={platform === 'manual'}>
          <li>
            Bấm biểu tượng <b className="text-ink">cài đặt</b> ở cuối thanh địa chỉ, hoặc menu <b className="text-ink">⋮ / …</b> →{' '}
            <b className="text-ink">Ứng dụng</b> → <b className="text-ink">Cài đặt trang này dưới dạng ứng dụng</b>.
          </li>
          <li>App mở trong cửa sổ riêng, có icon ở Start menu / Dock.</li>
        </Step>
        <p className="flex items-start gap-2 text-sm text-ink-muted">
          <Wifi className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Sau khi cài, app vẫn chạy khi mất mạng. Tiến độ lưu riêng trên từng máy.
        </p>
      </div>
    </Dialog>
  )
}
