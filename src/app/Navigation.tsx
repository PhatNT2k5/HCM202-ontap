import {
  BookOpen,
  ChartColumn,
  CloudCheck,
  Download,
  Ellipsis,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  Moon,
  RotateCcw,
  Shuffle,
  Sun,
  Timer,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Dialog } from '../design/components/Dialog'
import { useProgress } from '../features/progress/progressStore'
import { useInstall } from '../features/pwa/useInstall'
import { toggleSound, useSoundEnabled } from '../features/sound/sound'
import { toggleTheme, useTheme } from '../features/theme/theme'
import { cn } from '../lib/cn'
import { useRoute } from '../lib/router'
import { Logo } from './Logo'
import { NAV, activeNav, type NavId } from './nav'

const ICONS: Record<NavId, LucideIcon> = {
  home: LayoutDashboard,
  exams: FileText,
  chapters: BookOpen,
  teacher: GraduationCap,
  timeline: History,
  mock: Timer,
  random: Shuffle,
  wrong: RotateCcw,
  stats: ChartColumn,
  sync: CloudCheck,
}

const RAIL_ORDER: NavId[] = ['home', 'exams', 'chapters', 'teacher', 'timeline', 'mock', 'random', 'wrong', 'stats', 'sync']
const BAR_ORDER: NavId[] = ['home', 'exams', 'chapters', 'wrong']
const MORE_ORDER: NavId[] = ['teacher', 'timeline', 'mock', 'random', 'stats', 'sync']

function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null
  return (
    <span
      aria-hidden="true"
      className={cn(
        'absolute grid h-[18px] min-w-[18px] place-items-center rounded-full bg-bad px-1 text-[10px] leading-none font-semibold text-white tabular-nums',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  )
}

function useSettings() {
  const theme = useTheme()
  const sound = useSoundEnabled()
  const install = useInstall()
  return { theme, sound, install }
}

function RailButton({ label, onClick, pressed, children }: { label: string; onClick: () => void; pressed?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      className="group relative grid size-11 place-items-center rounded-md text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink [&_svg]:size-5"
    >
      {children}
      <Tip>{label}</Tip>
    </button>
  )
}

function Tip({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-full z-20 ml-3 rounded-sm bg-ink px-2.5 py-1 font-display text-xs font-medium whitespace-nowrap text-canvas opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      {children}
    </span>
  )
}

/** Desktop / tablet: narrow icon rail on the left, as in the reference design. */
export function IconRail() {
  const route = useRoute()
  const active = activeNav(route)
  const wrong = useProgress((p) => p.wrong.length)
  const { theme, sound, install } = useSettings()

  return (
    <aside className="fixed inset-y-3 left-3 z-30 hidden w-[72px] flex-col items-center rounded-xl border border-line bg-rail py-4 md:flex">
      <a href={NAV.home.href} className="group relative mb-6 grid size-11 place-items-center rounded-md text-ink" aria-label="HCM202 Ôn thi, về Tổng quan">
        <Logo className="size-8" />
        <Tip>HCM202 Ôn thi</Tip>
      </a>
      <nav aria-label="Điều hướng chính" className="flex flex-1 flex-col items-center gap-1.5">
        {RAIL_ORDER.map((id) => {
          const Icon = ICONS[id]
          const item = NAV[id]
          const label = id === 'wrong' && wrong > 0 ? `${item.label} (${wrong})` : item.label
          return (
            <a
              key={id}
              href={item.href}
              aria-label={label}
              aria-current={active === id ? 'page' : undefined}
              className="group relative grid size-11 place-items-center rounded-md text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink aria-[current=page]:bg-rail-active aria-[current=page]:text-rail-active-ink"
            >
              <Icon className="size-5" strokeWidth={1.8} />
              {id === 'wrong' && <CountBadge count={wrong} className="-top-1 -right-1" />}
              <Tip>{label}</Tip>
            </a>
          )
        })}
      </nav>
      <div className="flex flex-col items-center gap-1.5">
        {install.available && (
          <RailButton label="Cài app" onClick={() => void install.start()}>
            <Download />
          </RailButton>
        )}
        <RailButton label={sound ? 'Tắt âm thanh' : 'Bật âm thanh'} onClick={toggleSound} pressed={sound}>
          {sound ? <Volume2 /> : <VolumeX />}
        </RailButton>
        <RailButton label={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'} onClick={toggleTheme}>
          {theme === 'dark' ? <Sun /> : <Moon />}
        </RailButton>
      </div>
      {install.guide}
    </aside>
  )
}

const barItem =
  'relative flex flex-1 flex-col items-center gap-1 pt-2 pb-1.5 text-[11px] font-medium text-ink-muted aria-[current=page]:text-ink'
const barIcon =
  'grid h-8 w-12 place-items-center rounded-full transition-colors [&_svg]:size-5 group-aria-[current=page]:bg-rail-active group-aria-[current=page]:text-rail-active-ink'

/** Phones: the rail becomes a bottom bar; the less used items sit behind "Thêm". */
export function BottomBar() {
  const route = useRoute()
  const active = activeNav(route)
  const wrong = useProgress((p) => p.wrong.length)
  const { theme, sound, install } = useSettings()
  const [more, setMore] = useState(false)
  const moreActive = active !== null && MORE_ORDER.includes(active)

  return (
    <>
      <nav
        aria-label="Điều hướng chính"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-rail pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {BAR_ORDER.map((id) => {
          const Icon = ICONS[id]
          const item = NAV[id]
          return (
            <a
              key={id}
              href={item.href}
              aria-current={active === id ? 'page' : undefined}
              aria-label={id === 'wrong' && wrong > 0 ? `${item.label} (${wrong})` : undefined}
              className={cn('group', barItem)}
            >
              <span className={barIcon}>
                <Icon strokeWidth={1.8} />
              </span>
              {item.label}
              {id === 'wrong' && <CountBadge count={wrong} className="top-1 left-1/2 ml-2" />}
            </a>
          )
        })}
        <button
          type="button"
          onClick={() => setMore(true)}
          aria-haspopup="dialog"
          aria-current={moreActive ? 'page' : undefined}
          className={cn('group', barItem)}
        >
          <span className={barIcon}>
            <Ellipsis strokeWidth={1.8} />
          </span>
          Thêm
        </button>
      </nav>

      <Dialog open={more} onClose={() => setMore(false)} title="Thêm" placement="sheet">
        <ul className="grid grid-cols-2 gap-2">
          {MORE_ORDER.map((id) => {
            const Icon = ICONS[id]
            return (
              <li key={id}>
                <a
                  href={NAV[id].href}
                  onClick={() => setMore(false)}
                  aria-current={active === id ? 'page' : undefined}
                  className="flex h-14 items-center gap-3 rounded-md bg-surface-soft px-4 font-display text-[15px] font-medium aria-[current=page]:bg-rail-active aria-[current=page]:text-rail-active-ink"
                >
                  <Icon className="size-5" strokeWidth={1.8} /> {NAV[id].label}
                </a>
              </li>
            )
          })}
        </ul>
        <div className="mt-4 divide-y divide-line border-t border-line">
          <SheetToggle label="Giao diện tối" on={theme === 'dark'} onClick={toggleTheme} icon={theme === 'dark' ? <Moon /> : <Sun />} />
          <SheetToggle label="Âm thanh khi chấm" on={sound} onClick={toggleSound} icon={sound ? <Volume2 /> : <VolumeX />} />
          {install.available && (
            <button
              type="button"
              onClick={() => {
                setMore(false)
                void install.start()
              }}
              className="flex h-13 w-full items-center gap-3 text-left text-[15px] font-medium [&_svg]:size-5"
            >
              <Download /> Cài app lên máy
            </button>
          )}
        </div>
      </Dialog>
      {install.guide}
    </>
  )
}

function SheetToggle({ label, on, onClick, icon }: { label: string; on: boolean; onClick: () => void; icon: ReactNode }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className="flex h-13 w-full items-center gap-3 text-left text-[15px] font-medium [&_svg]:size-5"
    >
      {icon}
      <span className="flex-1">{label}</span>
      <span className={cn('relative h-6 w-11 rounded-full transition-colors', on ? 'bg-ink' : 'bg-line-strong')} aria-hidden="true">
        <span className={cn('absolute top-0.5 size-5 rounded-full bg-surface transition-[left]', on ? 'left-[22px]' : 'left-0.5')} />
      </span>
      <span className="sr-only">{on ? 'Đang bật' : 'Đang tắt'}</span>
    </button>
  )
}
