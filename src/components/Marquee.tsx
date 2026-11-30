import { Music } from './icons'

export function Marquee({ items }: { items: string[] }) {
  const line = items.join('   ✦   ')
  return (
    <div className="marquee" role="marquee" aria-label={items.join('. ')}>
      <div className="marquee__icon">
        <Music />
        <span>Đang phát:</span>
      </div>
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
