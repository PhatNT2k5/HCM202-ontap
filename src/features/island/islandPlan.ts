/**
 * What stands on the island for a given level and set of completed chapters.
 * Pure data shared by the 3D scene and the SVG fallback, so both always agree:
 * level 1 is bare soil with rocks, level 2 sprouts, level 3 adds a pond, levels 3–5
 * grow the forest, and every completed chapter adds its own cluster on the rim.
 *
 * Units are scene units on the top face: x to the right, z towards the viewer, radius ≈ 3.
 */
import type { IslandLevel } from '../progress/mastery'

export const ISLAND_RADIUS = 3

export type TreeKind = 'pine' | 'round'

export interface Spot {
  x: number
  z: number
  /** scale, 1 = normal size */
  s: number
}

export interface Tree extends Spot {
  kind: TreeKind
}

export interface Cluster {
  chapter: number
  x: number
  z: number
}

export interface IslandPlan {
  level: IslandLevel
  ground: 'soil' | 'grass'
  /** grass patches on bare soil (level 1 only) */
  patches: (Spot & { r: number })[]
  rocks: Spot[]
  sprouts: Spot[]
  trees: Tree[]
  pond: { x: number; z: number; r: number } | null
  flowers: Spot[]
  clusters: Cluster[]
}

/** grows front to back so early trees do not hide the clusters */
const GROVE: readonly Spot[] = [
  { x: -1.5, z: -0.5, s: 1 },
  { x: -0.9, z: -1.4, s: 0.85 },
  { x: 1.3, z: -1.3, s: 0.95 },
  { x: 2.0, z: -0.2, s: 1.1 },
  { x: -0.4, z: -0.6, s: 0.8 },
  { x: -2.1, z: 0.3, s: 0.75 },
  { x: 0.3, z: -1.9, s: 0.75 },
  { x: 1.6, z: 0.9, s: 0.8 },
  { x: -1.2, z: 0.9, s: 0.85 },
  { x: 0.6, z: -0.9, s: 0.9 },
  { x: -1.8, z: -1.4, s: 0.7 },
  { x: 2.3, z: -1.0, s: 0.7 },
  { x: -0.3, z: 1.5, s: 0.7 },
  { x: 1.0, z: 1.6, s: 0.65 },
]

export const TREES_BY_LEVEL: Readonly<Record<IslandLevel, number>> = { 1: 0, 2: 2, 3: 5, 4: 9, 5: 14 }

const SPROUTS: readonly Spot[] = [
  { x: -0.5, z: 0.3, s: 1 },
  { x: 0.9, z: 0.2, s: 1 },
  { x: 0.2, z: 1.0, s: 1 },
  { x: -1.3, z: 0, s: 1 },
  { x: 1.2, z: -0.5, s: 1 },
]

const ROCKS: readonly Spot[] = [
  { x: -0.8, z: 0.2, s: 1 },
  { x: 1.0, z: 0.6, s: 1.3 },
  { x: 0.3, z: -0.8, s: 0.8 },
]

const FLOWERS: readonly Spot[] = [
  { x: -1.6, z: 1.2, s: 1 },
  { x: -0.6, z: 2.0, s: 1 },
  { x: 0.9, z: 2.1, s: 1 },
  { x: 2.2, z: 0.8, s: 1 },
  { x: -0.6, z: -1.0, s: 1 },
]

const POND = { x: 0.5, z: 0.4, r: 0.6 }

/** chapter id → angle on the rim (degrees, 90 = facing the viewer) */
const CLUSTER_ANGLE: Readonly<Record<number, number>> = { 1: 165, 2: 125, 3: 90, 4: 55, 5: 15, 6: 270 }
const CLUSTER_RING = 2.25

export function clusterSpot(chapter: number): Cluster | null {
  const deg = CLUSTER_ANGLE[chapter]
  if (deg === undefined) return null
  const a = (deg * Math.PI) / 180
  return { chapter, x: round(Math.cos(a) * CLUSTER_RING), z: round(Math.sin(a) * CLUSTER_RING) }
}

const round = (n: number) => Math.round(n * 1000) / 1000

export function islandPlan(level: IslandLevel, completedChapters: readonly number[]): IslandPlan {
  const clusters = [...new Set(completedChapters)]
    .sort((a, b) => a - b)
    .flatMap((c) => {
      const spot = clusterSpot(c)
      return spot ? [spot] : []
    })
  return {
    level,
    ground: level === 1 ? 'soil' : 'grass',
    patches:
      level === 1
        ? [
            { x: -0.3, z: 0, s: 1, r: 1.4 },
            { x: 1.4, z: -0.4, s: 1, r: 0.7 },
          ]
        : [],
    rocks: level === 1 ? [...ROCKS] : [],
    sprouts: level === 2 ? [...SPROUTS] : [],
    trees: GROVE.slice(0, TREES_BY_LEVEL[level]).map((t, i) => ({ ...t, kind: i % 3 === 2 ? 'round' : 'pine' })),
    pond: level >= 3 ? POND : null,
    flowers: level === 5 ? [...FLOWERS] : [],
    clusters,
  }
}

/** Short spoken description, since the picture itself is not readable by screen readers. */
export function describeIsland(plan: IslandPlan, levelName: string): string {
  const parts = [`Đảo cấp ${plan.level}, ${levelName}`]
  if (plan.trees.length) parts.push(`${plan.trees.length} cây`)
  if (plan.pond) parts.push('có hồ nước')
  parts.push(plan.clusters.length ? `${plan.clusters.length} cụm chương đã hoàn thành` : 'chưa có cụm chương nào')
  return parts.join(', ')
}

// ---- drag to rotate, within limits ----

export interface Rotation {
  /** around the vertical axis (radians) */
  yaw: number
  /** tilt towards / away from the viewer (radians) */
  pitch: number
}

export const REST_ROTATION: Rotation = { yaw: -0.35, pitch: 0 }
export const ROTATION_LIMITS = { yaw: [-1.05, 0.35], pitch: [-0.12, 0.22] } as const

const clamp = (n: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, n))

/** Rotation after dragging dx/dy pixels on a canvas of the given size, clamped to the limits. */
export function dragRotation(start: Rotation, dx: number, dy: number, width: number, height: number): Rotation {
  return {
    yaw: clamp(start.yaw + (dx / Math.max(1, width)) * Math.PI, ROTATION_LIMITS.yaw),
    pitch: clamp(start.pitch + (dy / Math.max(1, height)) * Math.PI * 0.5, ROTATION_LIMITS.pitch),
  }
}
