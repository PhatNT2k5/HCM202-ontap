import { Check, CloudUpload, Copy, Link2, RefreshCw, Unlink } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { PageLayout, PageTitle } from '../../app/PageLayout'
import { Button } from '../../design/components/Button'
import { Card } from '../../design/components/Card'
import { Dialog } from '../../design/components/Dialog'
import { SectionHeading } from '../../design/components/SectionHeading'
import { cn } from '../../lib/cn'
import { href } from '../../lib/router'
import { formatCode } from './code'
import { createSyncCode, joinSyncCode, syncNow, unlinkSync, useSyncStatus, type SyncProblem } from './sync'

const PROBLEM_TEXT: Record<SyncProblem, string> = {
  offline: 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại; tiến độ vẫn lưu trên máy này.',
  'not-found': 'Không tìm thấy mã này. Mã có thể gõ sai, hoặc đã hết hạn vì một năm không dùng.',
  'not-configured': 'Máy chủ đồng bộ chưa được bật cho trang này.',
  'too-large': 'Dữ liệu tiến độ quá lớn để đồng bộ.',
  'bad-code': 'Mã gồm 8 ký tự chữ và số, ví dụ K7Q2-MX9P.',
  server: 'Máy chủ đồng bộ đang lỗi. Thử lại sau ít phút.',
}

const two = (n: number) => String(n).padStart(2, '0')
/** "21:03, 05/12" */
const clock = (ms: number) => {
  const d = new Date(ms)
  return `${two(d.getHours())}:${two(d.getMinutes())}, ${two(d.getDate())}/${two(d.getMonth() + 1)}`
}

function ProblemNote({ problem }: { problem: SyncProblem | null }) {
  if (!problem) return null
  return (
    <p role="alert" className="mt-4 rounded-md bg-bad-soft px-4 py-3 text-[15px] text-ink">
      {PROBLEM_TEXT[problem]}
    </p>
  )
}

function Linked() {
  const { link, busy, problem } = useSyncStatus()
  const [copied, setCopied] = useState(false)
  const [confirm, setConfirm] = useState(false)
  if (!link) return null
  const shown = formatCode(link.code)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shown)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.warn('[sync] clipboard unavailable', error)
    }
  }

  return (
    <Card className="max-w-2xl p-5 sm:p-7">
      <SectionHeading icon={<Link2 />} className="mb-4">
        Máy này đang đồng bộ
      </SectionHeading>
      <p className="text-sm text-ink-muted">Mã đồng bộ</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <output className="font-display text-4xl font-semibold tracking-[0.12em] tabular-nums select-all sm:text-5xl">{shown}</output>
        <Button variant="soft" size="sm" icon={copied ? <Check /> : <Copy />} onClick={() => void copy()} aria-live="polite">
          {copied ? 'Đã chép' : 'Chép mã'}
        </Button>
      </div>
      <p className="mt-4 text-[15px] text-ink-muted">
        Trên điện thoại hoặc máy khác, mở trang này, chọn <b className="text-ink">Nhập mã</b> và gõ mã trên. Tiến độ của các máy được gộp
        lại và tự cập nhật mỗi khi bạn làm bài.
      </p>
      <p className="mt-4 text-sm text-ink-muted" aria-live="polite">
        {busy ? 'Đang đồng bộ…' : link.syncedAt ? `Đồng bộ lần cuối: ${clock(link.syncedAt)}` : 'Chưa đồng bộ lần nào.'}
      </p>
      <ProblemNote problem={problem} />
      <div className="mt-5 flex flex-wrap gap-2.5">
        <Button variant="accent" icon={<RefreshCw className={cn(busy && 'animate-spin')} />} onClick={() => void syncNow()} disabled={busy}>
          Đồng bộ ngay
        </Button>
        <Button variant="ghost" icon={<Unlink />} onClick={() => setConfirm(true)}>
          Ngừng đồng bộ trên máy này
        </Button>
      </div>
      <p className="mt-5 border-t border-line pt-4 text-sm text-ink-muted">
        Ai có mã đều xem và sửa được tiến độ này, nên đừng đăng mã công khai. Mã hết hạn nếu một năm không đồng bộ.
      </p>

      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Ngừng đồng bộ trên máy này?">
        <p className="text-[15px]">Máy này giữ nguyên tiến độ hiện có, chỉ không gửi và nhận thay đổi nữa. Các máy khác vẫn dùng mã {shown} bình thường.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirm(false)} autoFocus>
            Hủy
          </Button>
          <Button
            variant="solid"
            icon={<Unlink />}
            onClick={() => {
              unlinkSync()
              setConfirm(false)
            }}
          >
            Ngừng đồng bộ
          </Button>
        </div>
      </Dialog>
    </Card>
  )
}

function NotLinked() {
  const { busy, problem } = useSyncStatus()
  const [input, setInput] = useState('')
  const [action, setAction] = useState<'create' | 'join' | null>(null)
  const inputId = useId()

  const join = async (e: FormEvent) => {
    e.preventDefault()
    setAction('join')
    await joinSyncCode(input)
  }

  return (
    <div className="grid max-w-4xl gap-4 md:grid-cols-2">
      <Card className="flex flex-col p-5 sm:p-6">
        <SectionHeading icon={<CloudUpload />} className="mb-2">
          Tạo mã cho máy này
        </SectionHeading>
        <p className="mb-5 text-[15px] text-ink-muted">
          Tiến độ trên máy này được lưu lên máy chủ và đổi lấy một mã 8 ký tự. Nhập mã đó trên máy khác để dùng chung tiến độ.
        </p>
        <Button
          variant="accent"
          className="mt-auto w-full"
          icon={<CloudUpload />}
          disabled={busy}
          onClick={() => {
            setAction('create')
            void createSyncCode()
          }}
        >
          {busy && action === 'create' ? 'Đang tạo mã…' : 'Tạo mã đồng bộ'}
        </Button>
      </Card>
      <Card className="flex flex-col p-5 sm:p-6">
        <SectionHeading icon={<Link2 />} className="mb-2">
          Nhập mã từ máy khác
        </SectionHeading>
        <p className="mb-5 text-[15px] text-ink-muted">
          Tiến độ của hai máy được gộp lại, không mất câu nào: câu làm ở cả hai nơi lấy lần trả lời mới hơn.
        </p>
        <form onSubmit={(e) => void join(e)} className="mt-auto flex flex-wrap gap-2">
          <label htmlFor={inputId} className="sr-only">
            Mã đồng bộ
          </label>
          <input
            id={inputId}
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase())}
            placeholder="VD: K7Q2-MX9P"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            className="h-11 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-3 font-display text-lg tracking-[0.1em] text-ink placeholder:font-sans placeholder:text-[15px] placeholder:tracking-normal placeholder:text-ink-faint"
          />
          <Button type="submit" variant="solid" disabled={busy || input.trim() === ''}>
            {busy && action === 'join' ? 'Đang kết nối…' : 'Kết nối'}
          </Button>
        </form>
      </Card>
      <div className="md:col-span-2">
        <ProblemNote problem={problem} />
      </div>
    </div>
  )
}

/** "Đồng bộ": share progress between devices with a short code. */
export function SyncPage() {
  const { link } = useSyncStatus()
  return (
    <PageLayout crumbs={[{ label: 'HCM202', href: href('/') }, { label: 'Đồng bộ' }]}>
      <PageTitle lead="Dùng chung tiến độ, câu sai và bài đang làm giữa máy tính và điện thoại bằng một mã ngắn. Không cần tài khoản.">
        Đồng bộ thiết bị
      </PageTitle>
      {link ? <Linked /> : <NotLinked />}
    </PageLayout>
  )
}
