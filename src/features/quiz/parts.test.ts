import { describe, expect, it } from 'vitest'
import { PART_MAX, partIds, splitParts } from './parts'

const ids = (n: number) => Array.from({ length: n }, (_, i) => `q${i + 1}`)

describe('splitParts', () => {
  it('keeps a short list whole', () => {
    expect(splitParts(ids(19)).map((p) => p.ids.length)).toEqual([19])
    expect(splitParts(ids(PART_MAX)).map((p) => p.ids.length)).toEqual([20])
    expect(splitParts([])).toEqual([])
  })

  it('balances the parts and covers every question once, in order', () => {
    expect(splitParts(ids(52)).map((p) => p.ids.length)).toEqual([18, 17, 17])
    expect(splitParts(ids(60)).map((p) => p.ids.length)).toEqual([20, 20, 20])
    expect(splitParts(ids(118)).map((p) => p.ids.length)).toEqual([20, 20, 20, 20, 19, 19])
    const parts = splitParts(ids(75))
    expect(parts.flatMap((p) => p.ids)).toEqual(ids(75))
    expect(parts.map((p) => [p.index, p.from, p.to])).toEqual([
      [1, 1, 19],
      [2, 20, 38],
      [3, 39, 57],
      [4, 58, 75],
    ])
  })

  it('picks one part by number', () => {
    expect(partIds(ids(52), 2)).toEqual(ids(52).slice(18, 35))
    expect(partIds(ids(52), 4)).toEqual([])
  })
})
