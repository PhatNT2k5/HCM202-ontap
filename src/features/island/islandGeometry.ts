/**
 * Low-poly island body built in code: a slightly bumpy, irregular top, a band of soil,
 * and a faceted rock underside that tapers to a tip. Geometry is non-indexed so every
 * triangle gets its own normal, which gives the flat-shaded look.
 */
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { ISLAND_RADIUS } from './islandPlan'

type Vec3 = [number, number, number]

/** small deterministic PRNG, so the island looks the same on every visit */
function mulberry32(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SEGMENTS = 16
const SIDE_DEPTH = 0.45

function geometry(triangles: Vec3[][]): BufferGeometry {
  const positions = triangles.flatMap((tri) => tri.flat())
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.computeVertexNormals()
  return g
}

function ring(rand: () => number, radius: number, y: number, jitter: number, yJitter: number, twist = 0): Vec3[] {
  return Array.from({ length: SEGMENTS }, (_, i) => {
    const a = ((i + twist) / SEGMENTS) * Math.PI * 2
    const r = radius * (1 - jitter / 2 + rand() * jitter)
    return [Math.cos(a) * r, y + (rand() - 0.5) * yJitter, Math.sin(a) * r]
  })
}

/** quad strip from an inner/upper ring to an outer/lower one, wound so normals face out */
function band(upper: Vec3[], lower: Vec3[]): Vec3[][][] {
  return upper.map((p, i) => {
    const j = (i + 1) % upper.length
    return [
      [p, lower[j], lower[i]],
      [p, upper[j], lower[j]],
    ]
  })
}

export interface IslandBody {
  top: BufferGeometry
  side: BufferGeometry
  /** underside faces split into two tones for the faceted rock look */
  rock: BufferGeometry
  rockDark: BufferGeometry
}

export function buildIslandBody(seed = 202): IslandBody {
  const rand = mulberry32(seed)
  const R = ISLAND_RADIUS
  const center: Vec3 = [0, 0.02, 0]
  const mid = ring(rand, R * 0.55, 0.04, 0.12, 0.08)
  const rim = ring(rand, R * 1.03, 0.0, 0.1, 0.05)
  const lip = rim.map(([x, y, z]): Vec3 => [x * 0.98, y - SIDE_DEPTH - rand() * 0.12, z * 0.98])
  const belly = ring(rand, R * 0.66, -1.45, 0.2, 0.3, 0.5)
  const keel = ring(rand, R * 0.3, -2.6, 0.3, 0.3)
  const tip: Vec3 = [0.18, -3.55, 0.08]

  const top: Vec3[][] = [
    ...mid.map((p, i) => [center, mid[(i + 1) % SEGMENTS], p]),
    ...band(mid, rim).flat(),
  ]
  const side = band(rim, lip).flat()

  const under = [...band(lip, belly), ...band(belly, keel)].flat()
  const tipFaces: Vec3[][] = keel.map((p, i) => [p, keel[(i + 1) % SEGMENTS], tip])
  const all = [...under, ...tipFaces]
  // alternate tones by face, with a little randomness so it does not look striped
  const rock: Vec3[][] = []
  const rockDark: Vec3[][] = []
  all.forEach((tri, i) => ((i + (rand() < 0.3 ? 1 : 0)) % 2 ? rockDark : rock).push(tri))

  return { top: geometry(top), side: geometry(side), rock: geometry(rock), rockDark: geometry(rockDark) }
}
