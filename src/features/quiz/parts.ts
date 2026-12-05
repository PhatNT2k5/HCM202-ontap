/**
 * Splitting a long list (an exam, a chapter, a teacher set) into short parts that can be
 * studied in one sitting. Parts are balanced (52 → 18 + 17 + 17, never 20 + 20 + 12) and
 * keep the list's own order, so "Phần 2" always holds the same questions.
 */

/** a part holds at most this many questions */
export const PART_MAX = 20

export interface Part {
  /** 1-based */
  index: number
  /** 1-based positions in the whole list, inclusive */
  from: number
  to: number
  ids: string[]
}

export function splitParts(ids: readonly string[], max: number = PART_MAX): Part[] {
  if (ids.length === 0) return []
  const count = Math.ceil(ids.length / Math.max(1, max))
  const base = Math.floor(ids.length / count)
  const extra = ids.length % count // the first `extra` parts get one more
  const parts: Part[] = []
  let start = 0
  for (let i = 0; i < count; i++) {
    const size = base + (i < extra ? 1 : 0)
    parts.push({ index: i + 1, from: start + 1, to: start + size, ids: ids.slice(start, start + size) })
    start += size
  }
  return parts
}

/** The ids of part `part` (1-based), or [] when the list has no such part. */
export function partIds(ids: readonly string[], part: number): string[] {
  return splitParts(ids).find((p) => p.index === part)?.ids ?? []
}
