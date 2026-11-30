import type { CSSProperties } from 'react'
import { assetUrl } from '../data/catalog'

export type CatMood = 'sit' | 'happy' | 'sad' | 'read' | 'sleep' | 'trophy' | 'mailbox'

const CAT_ALT: Record<CatMood, string> = {
  sit: 'Mèo pixel ngồi cười',
  happy: 'Mèo pixel nhảy vui',
  sad: 'Mèo pixel buồn rơi nước mắt',
  read: 'Mèo pixel đeo kính đọc sách',
  sleep: 'Mèo pixel đang ngủ',
  trophy: 'Mèo pixel ôm cúp',
  mailbox: 'Mèo pixel bên hộp thư',
}

export function Cat({ mood, className = '', style }: { mood: CatMood; className?: string; style?: CSSProperties }) {
  return <img src={assetUrl(`art/cat-${mood}.webp`)} alt={CAT_ALT[mood]} className={className} style={style} draggable={false} />
}

export type SpriteName =
  | 'flower'
  | 'flower-2'
  | 'flower-3'
  | 'flower-4'
  | 'sprout'
  | 'sparkle'
  | 'sparkles'
  | 'crystal'
  | 'tulip'
  | 'branch'
  | 'pot'
  | 'cloud'
  | 'cloud-2'
  | 'cloud-3'
  | 'mushroom'
  | 'mushroom-2'
  | 'heart'
  | 'heart-2'
  | 'star'
  | 'star-2'
  | 'book'
  | 'watering-can'
  | 'acorn'
  | 'leaf'
  | 'berries'

export function Sprite({ name, size = 32, className = '', alt = '' }: { name: SpriteName; size?: number; className?: string; alt?: string }) {
  return (
    <img
      src={assetUrl(`art/icons/${name}.webp`)}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      className={className}
      style={{ objectFit: 'contain' }}
      draggable={false}
    />
  )
}

export interface DecorItem {
  name: SpriteName
  top: string
  left?: string
  right?: string
  size: number
  anim?: 'twinkle' | 'bob'
  delay?: number
  wide?: boolean
}

/** Scatter of small pixel sprites placed in the page margins. */
export function Decor({ items }: { items: DecorItem[] }) {
  return (
    <>
      {items.map((it, i) => (
        <span
          key={`${it.name}-${i}`}
          className={`decor ${it.anim ?? ''} ${it.wide ? 'decor--wide' : ''}`}
          style={{ top: it.top, left: it.left, right: it.right, width: it.size, animationDelay: `${it.delay ?? 0}s` }}
          aria-hidden="true"
        >
          <img src={assetUrl(`art/icons/${it.name}.webp`)} alt="" />
        </span>
      ))}
    </>
  )
}

export function Ground({ height = 64 }: { height?: number }) {
  return <div className="ground" style={{ height, backgroundImage: `url(${assetUrl('art/ground.webp')})` }} aria-hidden="true" />
}
