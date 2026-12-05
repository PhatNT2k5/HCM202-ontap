/**
 * Flat-shaded island drawn in SVG. It is the stand-in until the 3D island loads
 * and the fallback when WebGL is missing, so it follows the same rules: level 1 is bare
 * rock and soil, each level adds greenery, a completed chapter adds its cluster.
 */
import type { CSSProperties } from 'react'
import type { IslandLevel } from '../progress/mastery'
import { TREES_BY_LEVEL } from './islandPlan'

const v = (name: string): CSSProperties => ({ fill: `var(--island-${name})` })

/** top face: a slightly irregular ellipse around (200,120), so the island reads as land, not a box */
const CX = 200
const CY = 120
const RX = 150
const RY = 62
const SIDE = 20
const TIP = { x: 194, y: 272 }
const JITTER = [1, 0.95, 1, 0.97, 0.92, 1, 0.96, 1, 0.93, 0.98, 1, 0.94]
const RIM = JITTER.map((j, i) => {
  const a = (i / JITTER.length) * Math.PI * 2
  return { x: CX + Math.cos(a) * RX * j, y: CY + Math.sin(a) * RY * j }
})
/** front half of the rim (angles 0…180°), left to right as seen */
const FRONT = RIM.slice(0, JITTER.length / 2 + 1)
const pts = (list: { x: number; y: number }[]) => list.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
const TOP = pts(RIM)
const SIDES = FRONT.slice(0, -1).map((p, i) => {
  const q = FRONT[i + 1]
  return pts([p, q, { x: q.x, y: q.y + SIDE }, { x: p.x, y: p.y + SIDE }])
})
/** low-poly underside: a fan from the lower rim edge to the tip, through a jittered middle ring */
const MID = FRONT.map((p, i) => ({
  x: p.x + (TIP.x - p.x) * 0.5 + (i % 2 ? 8 : -6),
  y: p.y + SIDE + (TIP.y - p.y - SIDE) * 0.45 + (i % 3) * 6,
}))
const UNDERSIDE: { points: string; tone: 'rock' | 'rock-dark' | 'soil' }[] = FRONT.slice(0, -1).flatMap((p, i) => {
  const q = FRONT[i + 1]
  const a = { x: p.x, y: p.y + SIDE }
  const b = { x: q.x, y: q.y + SIDE }
  return [
    { points: pts([a, b, MID[i + 1], MID[i]]), tone: i % 2 ? 'rock-dark' : 'rock' },
    { points: pts([MID[i], MID[i + 1], TIP]), tone: i % 2 ? 'rock' : 'rock-dark' },
  ] as const
})

interface Spot {
  x: number
  y: number
  s: number
}

/** where trees can stand, front-to-back order handled by sorting on y */
const GROVE: Spot[] = [
  { x: 128, y: 108, s: 1 },
  { x: 152, y: 92, s: 0.8 },
  { x: 268, y: 96, s: 0.9 },
  { x: 292, y: 116, s: 1.1 },
  { x: 230, y: 150, s: 0.85 },
  { x: 108, y: 128, s: 0.75 },
  { x: 178, y: 78, s: 0.7 },
  { x: 312, y: 128, s: 0.7 },
  { x: 250, y: 160, s: 0.75 },
  { x: 146, y: 140, s: 0.95 },
  { x: 214, y: 82, s: 0.8 },
  { x: 90, y: 118, s: 0.65 },
  { x: 284, y: 142, s: 0.8 },
  { x: 176, y: 156, s: 0.7 },
]
const SPROUTS: Spot[] = [
  { x: 160, y: 120, s: 1 },
  { x: 250, y: 120, s: 1 },
  { x: 205, y: 140, s: 1 },
  { x: 120, y: 120, s: 1 },
  { x: 285, y: 110, s: 1 },
]

/** the six chapter clusters, placed around the rim (chapter id → spot) */
const CLUSTER_SPOTS: Record<number, Spot> = {
  1: { x: 98, y: 120, s: 1 },
  2: { x: 150, y: 150, s: 1 },
  3: { x: 205, y: 166, s: 1 },
  4: { x: 262, y: 150, s: 1 },
  5: { x: 305, y: 122, s: 1 },
  6: { x: 200, y: 76, s: 1 },
}

function Pine({ x, y, s }: Spot) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-2.5} y={-6} width={5} height={10} style={v('trunk')} />
      <polygon points="0,-46 -15,-10 0,-14" style={v('pine')} />
      <polygon points="0,-46 15,-10 0,-14" style={v('pine-dark')} />
      <polygon points="0,-30 -18,-2 0,-6" style={v('pine')} />
      <polygon points="0,-30 18,-2 0,-6" style={v('pine-dark')} />
    </g>
  )
}

function RoundTree({ x, y, s }: Spot) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-2} y={-8} width={4} height={12} style={v('trunk')} />
      <polygon points="0,-34 -14,-20 -10,-6 0,-10" style={v('leaf')} />
      <polygon points="0,-34 14,-20 10,-6 0,-10" style={v('grass-dark')} />
    </g>
  )
}

function Sprout({ x, y }: Spot) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <polygon points="0,0 -7,-8 -1,-3" style={v('leaf')} />
      <polygon points="0,0 7,-10 1,-3" style={v('grass-dark')} />
    </g>
  )
}

function Rock({ x, y, s }: Spot) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <polygon points="-10,0 -4,-9 6,-7 10,0" style={v('rock')} />
      <polygon points="-4,-9 6,-7 10,0 2,-2" style={v('rock-dark')} />
    </g>
  )
}

function Cluster({ x, y }: Spot) {
  return (
    <g>
      <polygon points={`${x - 16},${y + 2} ${x},${y - 5} ${x + 16},${y + 2} ${x},${y + 9}`} style={v('grass-dark')} />
      <circle cx={x - 7} cy={y + 1} r={2.2} style={v('flower')} />
      <circle cx={x + 6} cy={y + 3} r={2.2} style={v('flower')} />
      <RoundTree x={x} y={y + 2} s={0.8} />
    </g>
  )
}

interface IslandStillProps {
  level: IslandLevel
  /** chapter ids whose score reached the completion mark */
  clusters: readonly number[]
  /** spoken description; defaults to the level alone */
  label?: string
  className?: string
}

export function IslandStill({ level, clusters, label, className }: IslandStillProps) {
  const trees = GROVE.slice(0, TREES_BY_LEVEL[level])
  const items = [
    ...trees.map((t, i) => ({ y: t.y, el: i % 3 === 2 ? <RoundTree key={`t${i}`} {...t} /> : <Pine key={`t${i}`} {...t} /> })),
    ...clusters.flatMap((c) => {
      const spot = CLUSTER_SPOTS[c]
      return spot ? [{ y: spot.y, el: <Cluster key={`c${c}`} {...spot} /> }] : []
    }),
  ].sort((a, b) => a.y - b.y)

  return (
    <svg viewBox="0 36 400 282" className={className} role="img" aria-label={label ?? `Đảo cấp ${level}`}>
      <ellipse cx={200} cy={306} rx={110} ry={9} style={{ fill: "var(--ink)" }} opacity={0.08} />
      {UNDERSIDE.map((f) => (
        <polygon key={f.points} points={f.points} style={v(f.tone)} />
      ))}
      {SIDES.map((points, i) => (
        <polygon key={points} points={points} style={{ fill: 'var(--island-soil)', filter: `brightness(${i % 2 ? 0.72 : 0.8})` }} />
      ))}
      <polygon points={TOP} style={v(level === 1 ? 'soil' : 'grass')} />
      {level === 1 && (
        <>
          <ellipse cx={186} cy={118} rx={70} ry={26} style={v('grass')} opacity={0.5} />
          <ellipse cx={268} cy={112} rx={34} ry={13} style={v('grass')} opacity={0.4} />
          <Rock x={150} y={118} s={1} />
          <Rock x={262} y={128} s={1.3} />
          <Rock x={210} y={98} s={0.8} />
        </>
      )}
      {level >= 2 && <ellipse cx={230} cy={104} rx={90} ry={30} style={v('grass-dark')} opacity={0.3} />}
      {level >= 3 && (
        <g>
          <polygon points="196,108 236,124 200,138 164,122" style={v('water-dark')} />
          <polygon points="198,111 230,124 200,134 170,122" style={v('water')} />
        </g>
      )}
      {level === 2 && SPROUTS.map((s) => <Sprout key={`${s.x}-${s.y}`} {...s} />)}
      {items.map((i) => i.el)}
      {level === 5 &&
        [
          [120, 140],
          [170, 168],
          [240, 170],
          [300, 136],
          [180, 96],
        ].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={2.6} style={v('flower')} />)}
    </svg>
  )
}
