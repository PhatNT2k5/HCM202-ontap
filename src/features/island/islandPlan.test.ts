import { describe, expect, it } from 'vitest'
import type { IslandLevel } from '../progress/mastery'
import {
  ISLAND_RADIUS,
  REST_ROTATION,
  ROTATION_LIMITS,
  TREES_BY_LEVEL,
  clusterSpot,
  describeIsland,
  dragRotation,
  islandPlan,
} from './islandPlan'

const LEVELS: IslandLevel[] = [1, 2, 3, 4, 5]

describe('islandPlan', () => {
  it('starts bare and grows with every level', () => {
    const l1 = islandPlan(1, [])
    expect(l1.ground).toBe('soil')
    expect(l1.rocks.length).toBeGreaterThan(0)
    expect(l1.trees).toHaveLength(0)
    expect(l1.pond).toBeNull()

    expect(islandPlan(2, []).sprouts.length).toBeGreaterThan(0)
    expect(islandPlan(3, []).pond).not.toBeNull()
    expect(islandPlan(5, []).flowers.length).toBeGreaterThan(0)

    const counts = LEVELS.map((l) => islandPlan(l, []).trees.length)
    expect(counts).toEqual(LEVELS.map((l) => TREES_BY_LEVEL[l]))
    expect([...counts].sort((a, b) => a - b)).toEqual(counts)
  })

  it('adds one cluster per completed chapter, ignoring unknown or repeated ids', () => {
    const plan = islandPlan(3, [4, 1, 4, 9])
    expect(plan.clusters.map((c) => c.chapter)).toEqual([1, 4])
    expect(clusterSpot(9)).toBeNull()
  })

  it('keeps every object on the top face and clear of the pond', () => {
    const plan = islandPlan(5, [1, 2, 3, 4, 5, 6])
    const items = [...plan.trees, ...plan.flowers, ...plan.clusters]
    for (const p of items) expect(Math.hypot(p.x, p.z)).toBeLessThan(ISLAND_RADIUS * 0.9)
    const pond = plan.pond!
    for (const t of plan.trees) expect(Math.hypot(t.x - pond.x, t.z - pond.z)).toBeGreaterThan(pond.r + 0.3)
  })

  it('describes the island for screen readers', () => {
    expect(describeIsland(islandPlan(1, []), 'Đảo trọc')).toBe('Đảo cấp 1, Đảo trọc, chưa có cụm chương nào')
    expect(describeIsland(islandPlan(4, [2, 3]), 'Đảo rừng thưa')).toBe(
      'Đảo cấp 4, Đảo rừng thưa, 9 cây, có hồ nước, 2 cụm chương đã hoàn thành',
    )
  })
})

describe('dragRotation', () => {
  it('turns with the drag and stops at the limits', () => {
    const turned = dragRotation(REST_ROTATION, 50, 0, 400, 300)
    expect(turned.yaw).toBeCloseTo(REST_ROTATION.yaw + Math.PI / 8)
    expect(turned.pitch).toBe(REST_ROTATION.pitch)

    const far = dragRotation(REST_ROTATION, 5000, 5000, 400, 300)
    expect(far).toEqual({ yaw: ROTATION_LIMITS.yaw[1], pitch: ROTATION_LIMITS.pitch[1] })
    const back = dragRotation(REST_ROTATION, -5000, -5000, 400, 300)
    expect(back).toEqual({ yaw: ROTATION_LIMITS.yaw[0], pitch: ROTATION_LIMITS.pitch[0] })
  })

  it('survives a zero-size canvas', () => {
    expect(Number.isFinite(dragRotation(REST_ROTATION, 10, 10, 0, 0).yaw)).toBe(true)
  })
})
