/**
 * Merging the progress of two devices into one, so linking a device never loses work:
 * - a question answered on both keeps the more recent answer;
 * - finished-run history is the union of both;
 * - a list with a run on both keeps the newer run (the same run: the one further along).
 * The result does not depend on key order, so comparing canonical JSON tells whether anything changed.
 */
import { MAX_SESSIONS, type ProgressState, type QuestionStat, type SavedSession } from '../progress/store'

function newerStat(a: QuestionStat | undefined, b: QuestionStat | undefined): QuestionStat | undefined {
  if (!a || !b) return a ?? b
  if (a.lastAt !== b.lastAt) return a.lastAt > b.lastAt ? a : b
  return b.attempts > a.attempts ? b : a
}

/** How far along a run is: later rounds, then more answers; a finished run is furthest. */
function reach(s: SavedSession): number {
  if (s.finished) return Number.MAX_SAFE_INTEGER
  return (s.round ?? 1) * 100_000 + Object.keys(s.answers ?? {}).length
}

function newerRun(a: SavedSession | undefined, b: SavedSession | undefined): SavedSession | undefined {
  if (!a || !b) return a ?? b
  if (a.startedAt !== b.startedAt) return a.startedAt > b.startedAt ? a : b
  return reach(b) > reach(a) ? b : a
}

const sortedKeys = (...objects: Record<string, unknown>[]) => [...new Set(objects.flatMap((o) => Object.keys(o)))].sort()

/** `local` wins every tie; fields this version does not know are kept from both. */
export function mergeProgress(local: ProgressState, remote: ProgressState): ProgressState {
  const stats: Record<string, QuestionStat> = {}
  for (const id of sortedKeys(local.stats, remote.stats)) {
    const s = newerStat(local.stats[id], remote.stats[id])
    if (s) stats[id] = s
  }

  // still wrong = listed on either device and the latest answer (if any) is wrong
  const wrong = [...new Set([...local.wrong, ...remote.wrong])].filter((id) => stats[id]?.lastCorrect !== true)

  const byId = new Map(remote.sessions.map((s) => [s.id, s]))
  for (const s of local.sessions) byId.set(s.id, s)
  const sessions = [...byId.values()].sort((a, b) => b.finishedAt - a.finishedAt || a.id.localeCompare(b.id)).slice(0, MAX_SESSIONS)

  const active: Record<string, SavedSession> = {}
  for (const key of sortedKeys(local.active, remote.active)) {
    const run = newerRun(local.active[key], remote.active[key])
    if (run) active[key] = run
  }

  const merged: ProgressState = { ...remote, ...local, stats, wrong, sessions, active }
  const retry = local.retry ?? remote.retry
  if (retry !== undefined) merged.retry = retry
  if (local.seenClusters || remote.seenClusters) {
    merged.seenClusters = [...new Set([...(local.seenClusters ?? []), ...(remote.seenClusters ?? [])])].sort((a, b) => a - b)
  }
  return merged
}

/** JSON with object keys sorted at every level, to compare two states by content. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (v === null || typeof v !== 'object' || Array.isArray(v)) return v
    const obj = v as Record<string, unknown>
    return Object.fromEntries(Object.keys(obj).sort().map((k) => [k, obj[k]]))
  })
}
