import { ArrowRight, Leaf } from 'lucide-react'
import { useEffect, useState } from 'react'
import { buttonClass } from '../design/components/buttonClass'
import { CHAPTER_BY_ID } from '../data/catalog'
import { useProgress } from '../features/progress/progressStore'
import { useMastery } from '../features/progress/useMastery'
import { applyUpdate, dismissOfflineReady, usePwa } from '../features/pwa/pwa'
import { pickNotice } from './notice'

const chapterName = (id: number) => `Chương ${CHAPTER_BY_ID.get(id)?.roman ?? id}`

/** a running mock's "đã hết giờ" text should flip without a reload */
function useMinuteClock(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  return now
}

/** The green strip at the foot of every page except the quiz. */
export function NoticeStrip() {
  const pwa = usePwa()
  const progress = useProgress()
  const summary = useMastery()
  const now = useMinuteClock()
  const notice = pickNotice({ needRefresh: pwa.needRefresh, offlineReady: pwa.offlineReady, progress, summary, now, chapterName })

  // the offline notice is informational: let it go away by itself
  useEffect(() => {
    if (!pwa.offlineReady) return
    const timer = window.setTimeout(dismissOfflineReady, 6000)
    return () => window.clearTimeout(timer)
  }, [pwa.offlineReady])

  const action = notice.action
  return (
    <div className="pointer-events-none sticky bottom-3 z-20 px-4 max-md:bottom-[calc(76px+env(safe-area-inset-bottom))] md:px-8">
      <div
        role="status"
        className="pointer-events-auto flex items-center gap-3 rounded-lg bg-strip-gradient py-2.5 pr-2.5 pl-4 text-strip-ink sm:gap-4 sm:pl-5"
      >
        <Leaf className="size-5 shrink-0" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-sm leading-snug font-medium sm:text-[15px]">{notice.text}</p>
        {action?.kind === 'link' && (
          <a href={action.href} className={buttonClass('solid', 'sm', 'shrink-0')}>
            {action.label}
            <ArrowRight className="max-sm:hidden" />
          </a>
        )}
        {action?.kind === 'update' && (
          <button type="button" onClick={() => void applyUpdate()} className={buttonClass('solid', 'sm', 'shrink-0')}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  )
}
