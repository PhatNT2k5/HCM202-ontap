/**
 * Keeping this device's progress in step with others that share a sync code (see api/sync.ts).
 * Each exchange: read the server copy, merge it into local progress, and write the merge back
 * on the revision it was based on; if another device wrote in between, merge again and retry.
 * Runs after local changes (debounced), when the app comes back to the front, when the
 * network returns and once a minute while visible.
 */
import { useSyncExternalStore } from 'react'
import { getProgress, parseForeignProgress, progressStore, replaceProgress } from '../progress/progressStore'
import { normalizeCode } from './code'
import { canonicalJson, mergeProgress } from './merge'

const LINK_KEY = 'hcm202:sync'
const API = '/api/sync'
const CHANGE_DELAY_MS = 4000
const POLL_MS = 60_000
const MAX_CONFLICTS = 3

export interface SyncLink {
  code: string
  /** server revision this device last saw */
  rev: number
  /** epoch ms of the last exchange that went through */
  syncedAt: number
}

export type SyncProblem = 'offline' | 'not-found' | 'not-configured' | 'too-large' | 'bad-code' | 'server'

export interface SyncStatus {
  link: SyncLink | null
  busy: boolean
  problem: SyncProblem | null
}

interface RemoteDoc {
  rev: number
  updatedAt: number
  data: unknown
}

// ---------- state ----------

function loadLink(): SyncLink | null {
  try {
    const raw = window.localStorage.getItem(LINK_KEY)
    if (!raw) return null
    const v = JSON.parse(raw) as Partial<SyncLink>
    const code = typeof v.code === 'string' ? normalizeCode(v.code) : null
    return code ? { code, rev: Number(v.rev) || 0, syncedAt: Number(v.syncedAt) || 0 } : null
  } catch (error) {
    console.warn('[sync] stored link unreadable', error)
    return null
  }
}

let status: SyncStatus = { link: typeof window === 'undefined' ? null : loadLink(), busy: false, problem: null }
const listeners = new Set<() => void>()

function update(patch: Partial<SyncStatus>): void {
  status = { ...status, ...patch }
  if (patch.link !== undefined) {
    try {
      if (patch.link) window.localStorage.setItem(LINK_KEY, JSON.stringify(patch.link))
      else window.localStorage.removeItem(LINK_KEY)
    } catch (error) {
      console.warn('[sync] cannot store link', error)
    }
  }
  listeners.forEach((fn) => fn())
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => status,
    () => status,
  )
}

// ---------- server ----------

type Reply = { status: number; body: unknown }

async function call(method: 'GET' | 'POST' | 'PUT', options: { query?: string; body?: unknown } = {}): Promise<Reply | 'offline'> {
  try {
    const res = await fetch(`${API}${options.query ?? ''}`, {
      method,
      cache: 'no-store',
      headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
    const body: unknown = await res.json().catch(() => null)
    return { status: res.status, body }
  } catch (error) {
    console.warn('[sync] network error', error)
    return 'offline'
  }
}

function problemOf(reply: Reply | 'offline'): SyncProblem {
  if (reply === 'offline') return 'offline'
  switch (reply.status) {
    case 404:
      return 'not-found'
    case 503:
      return 'not-configured'
    case 413:
      return 'too-large'
    default:
      return 'server'
  }
}

const isDoc = (v: unknown): v is RemoteDoc =>
  typeof v === 'object' && v !== null && Number.isInteger((v as RemoteDoc).rev) && typeof (v as RemoteDoc).data === 'object'

// ---------- exchange ----------

/** our own writes to the progress store, which must not schedule another sync */
let applying = false

function apply(next: ReturnType<typeof getProgress>): void {
  applying = true
  try {
    replaceProgress(next)
  } finally {
    applying = false
  }
}

/** Merge `doc` into local progress and write the merge back until the server takes it. */
async function exchange(code: string, first: RemoteDoc): Promise<SyncLink | SyncProblem> {
  let doc = first
  for (let attempt = 0; attempt < MAX_CONFLICTS; attempt++) {
    const local = getProgress()
    const merged = mergeProgress(local, parseForeignProgress(doc.data))
    const mergedJson = canonicalJson(merged)
    if (mergedJson !== canonicalJson(local)) apply(merged)
    if (mergedJson === canonicalJson(doc.data)) return { code, rev: doc.rev, syncedAt: Date.now() }
    const put = await call('PUT', { body: { code, baseRev: doc.rev, data: merged } })
    if (put !== 'offline' && put.status === 200) {
      return { code, rev: Number((put.body as { rev?: number } | null)?.rev) || doc.rev + 1, syncedAt: Date.now() }
    }
    if (put !== 'offline' && put.status === 409 && isDoc(put.body)) {
      doc = put.body // another device wrote first: merge theirs too
      continue
    }
    return problemOf(put)
  }
  return 'server'
}

async function pullAndExchange(code: string): Promise<SyncLink | SyncProblem> {
  const got = await call('GET', { query: `?code=${code}` })
  if (got === 'offline' || got.status !== 200) return problemOf(got)
  return isDoc(got.body) ? exchange(code, got.body) : 'server'
}

function settle(result: SyncLink | SyncProblem): boolean {
  if (typeof result === 'string') {
    update({ busy: false, problem: result })
    return false
  }
  update({ busy: false, problem: null, link: result })
  return true
}

// ---------- actions ----------

/** Upload this device's progress under a new code. */
export async function createSyncCode(): Promise<boolean> {
  update({ busy: true, problem: null })
  const reply = await call('POST', { body: { data: getProgress() } })
  if (reply === 'offline' || reply.status !== 201) return settle(problemOf(reply))
  const body = reply.body as { code?: unknown; rev?: unknown } | null
  const code = typeof body?.code === 'string' ? normalizeCode(body.code) : null
  return settle(code ? { code, rev: Number(body?.rev) || 1, syncedAt: Date.now() } : 'server')
}

/** Link this device to an existing code: both progresses are merged, nothing is lost. */
export async function joinSyncCode(input: string): Promise<boolean> {
  const code = normalizeCode(input)
  if (!code) {
    update({ problem: 'bad-code' })
    return false
  }
  update({ busy: true, problem: null })
  return settle(await pullAndExchange(code))
}

let running: Promise<boolean> | null = null
let again = false

/** One exchange now; a request while one is running queues exactly one more. */
export function syncNow(): Promise<boolean> {
  const link = status.link
  if (!link) return Promise.resolve(false)
  if (running) {
    again = true
    return running
  }
  update({ busy: true })
  running = pullAndExchange(link.code)
    .then(settle)
    .finally(() => {
      running = null
      if (again) {
        again = false
        void syncNow()
      }
    })
  return running
}

/** Stop syncing on this device; its progress stays as it is, the code keeps working elsewhere. */
export function unlinkSync(): void {
  update({ link: null, problem: null })
}

// ---------- automatic ----------

let started = false

export function startAutoSync(): void {
  if (started || typeof window === 'undefined') return
  started = true
  let timer: number | undefined

  progressStore.subscribe(() => {
    if (applying || !status.link) return
    window.clearTimeout(timer)
    timer = window.setTimeout(() => void syncNow(), CHANGE_DELAY_MS)
  })
  const whenVisible = () => {
    if (document.visibilityState === 'visible' && status.link) void syncNow()
  }
  document.addEventListener('visibilitychange', whenVisible)
  window.addEventListener('online', whenVisible)
  window.setInterval(whenVisible, POLL_MS)
  whenVisible()
}
