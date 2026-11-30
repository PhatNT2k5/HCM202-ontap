import { toggleMusic, useSoundSettings } from '../features/sound/sound'
import { Music, Pause, Play } from './icons'

export function Marquee({ items }: { items: string[] }) {
  const { music } = useSoundSettings()
  const line = items.join('   ✦   ')
  return (
    <div className={`marquee ${music ? 'marquee--playing' : ''}`} role="region" aria-label="Trình phát nhạc nền">
      <button
        type="button"
        className="marquee__icon"
        onClick={toggleMusic}
        aria-pressed={music}
        data-silent="1"
        title={music ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền lo-fi'}
      >
        <span className="marquee__play">{music ? <Pause /> : <Play />}</span>
        <Music />
        <span>{music ? 'Đang phát:' : 'Bấm để phát:'}</span>
      </button>
      <div className="marquee__track" aria-hidden="true">
        <div className="marquee__inner">
          <span>{line}</span>
          <span>{line}</span>
        </div>
      </div>
      <div className="marquee__eq" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  )
}
