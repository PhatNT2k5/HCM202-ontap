/**
 * Sync API (Vercel Function): one progress document per 8-character code, kept in Upstash Redis
 * through its REST API (plain fetch, no SDK). Whoever has the code can read and write the document.
 *
 *   GET  /api/sync                          → 200 {ok} when storage is configured, else 503
 *   POST /api/sync   {data}                 → 201 {code, rev, updatedAt}
 *   GET  /api/sync?code=XXXXXXXX            → 200 {rev, updatedAt, data} | 404
 *   PUT  /api/sync   {code, baseRev, data}  → 200 {rev, updatedAt} | 409 {rev, updatedAt, data} | 404
 *
 * A write only lands on the revision it was based on (compare-and-set in a Lua script),
 * so two devices writing at once never silently overwrite each other: the loser gets 409,
 * merges and retries. Self-contained on purpose: Vercel compiles each function on its own.
 */

/** Crockford base32: no I, L, O, U, so a code read aloud or typed on a phone is not mistaken. */
export const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const CODE_LENGTH = 8
const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{8}$/
/** a full progress state is ~100 kB; this leaves room and keeps abuse small */
export const MAX_BODY_CHARS = 1_000_000
/** a code nobody wrote to for a year is dropped */
export const TTL_SECONDS = 365 * 24 * 60 * 60

export interface SyncDoc {
  rev: number
  updatedAt: number
  data: unknown
}

export type UpdateOutcome = { kind: 'ok'; rev: number } | { kind: 'missing' } | { kind: 'conflict'; current: SyncDoc }

export interface SyncStore {
  read(code: string): Promise<SyncDoc | null>
  /** false when the code is taken */
  create(code: string, json: string, now: number): Promise<boolean>
  update(code: string, baseRev: number, json: string, now: number): Promise<UpdateOutcome>
}

export function isCode(value: unknown): value is string {
  return typeof value === 'string' && CODE_RE.test(value)
}

export function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
  // 256 is a multiple of 32, so every letter is equally likely
  return Array.from(bytes, (b) => CODE_ALPHABET[b & 31]).join('')
}

// ---------- storage ----------

const keyOf = (code: string) => `hcm202:sync:${code}`

const CREATE_LUA = `
if redis.call('EXISTS', KEYS[1]) == 1 then return 0 end
redis.call('HSET', KEYS[1], 'rev', 1, 'updatedAt', ARGV[2], 'data', ARGV[1])
redis.call('EXPIRE', KEYS[1], ARGV[3])
return 1`

const UPDATE_LUA = `
local rev = redis.call('HGET', KEYS[1], 'rev')
if not rev then return -1 end
if tonumber(rev) ~= tonumber(ARGV[1]) then return -2 end
local nextRev = tonumber(rev) + 1
redis.call('HSET', KEYS[1], 'rev', nextRev, 'updatedAt', ARGV[3], 'data', ARGV[2])
redis.call('EXPIRE', KEYS[1], ARGV[4])
return nextRev`

function docFromHash(flat: readonly string[]): SyncDoc | null {
  if (flat.length === 0) return null
  const fields = new Map<string, string>()
  for (let i = 0; i + 1 < flat.length; i += 2) fields.set(flat[i], flat[i + 1])
  const rev = Number(fields.get('rev'))
  const raw = fields.get('data')
  if (!Number.isInteger(rev) || raw === undefined) return null
  return { rev, updatedAt: Number(fields.get('updatedAt')) || 0, data: JSON.parse(raw) as unknown }
}

type Fetch = (input: string, init: RequestInit) => Promise<Response>

export function upstashStore(url: string, token: string, fetchFn: Fetch = fetch): SyncStore {
  const call = async (command: (string | number)[]): Promise<unknown> => {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    })
    const body = (await res.json().catch(() => ({}))) as { result?: unknown; error?: string }
    if (!res.ok || body.error !== undefined) throw new Error(`upstash ${res.status}: ${body.error ?? 'no body'}`)
    return body.result
  }
  const read = async (code: string) => docFromHash((await call(['HGETALL', keyOf(code)])) as string[])
  return {
    read,
    async create(code, json, now) {
      return (await call(['EVAL', CREATE_LUA, 1, keyOf(code), json, now, TTL_SECONDS])) === 1
    },
    async update(code, baseRev, json, now) {
      const result = Number(await call(['EVAL', UPDATE_LUA, 1, keyOf(code), baseRev, json, now, TTL_SECONDS]))
      if (result === -1) return { kind: 'missing' }
      if (result === -2) {
        const current = await read(code)
        return current ? { kind: 'conflict', current } : { kind: 'missing' }
      }
      return { kind: 'ok', rev: result }
    },
  }
}

/** In-memory storage: unit tests and the local dev server only. */
export function memoryStore(): SyncStore {
  const docs = new Map<string, { rev: number; updatedAt: number; json: string }>()
  const read = async (code: string): Promise<SyncDoc | null> => {
    const d = docs.get(code)
    return d ? { rev: d.rev, updatedAt: d.updatedAt, data: JSON.parse(d.json) as unknown } : null
  }
  return {
    read,
    async create(code, json, now) {
      if (docs.has(code)) return false
      docs.set(code, { rev: 1, updatedAt: now, json })
      return true
    },
    async update(code, baseRev, json, now) {
      const d = docs.get(code)
      if (!d) return { kind: 'missing' }
      if (d.rev !== baseRev) return { kind: 'conflict', current: (await read(code)) as SyncDoc }
      docs.set(code, { rev: d.rev + 1, updatedAt: now, json })
      return { kind: 'ok', rev: d.rev + 1 }
    },
  }
}

// ---------- HTTP ----------

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

async function readBody(request: Request): Promise<Record<string, unknown> | Response> {
  const text = await request.text()
  if (text.length > MAX_BODY_CHARS) return json(413, { error: 'too-large' })
  try {
    const body: unknown = JSON.parse(text)
    if (!isObject(body) || !isObject(body.data)) return json(400, { error: 'bad-request' })
    return body
  } catch {
    return json(400, { error: 'bad-request' })
  }
}

export interface HandlerOptions {
  now?: () => number
  newCode?: () => string
}

export function createSyncHandler(getStore: () => SyncStore | null, { now = Date.now, newCode = randomCode }: HandlerOptions = {}) {
  return async function handle(request: Request): Promise<Response> {
    const store = getStore()
    if (!store) return json(503, { error: 'not-configured' })
    try {
      if (request.method === 'GET') {
        const code = new URL(request.url).searchParams.get('code')
        if (code === null) return json(200, { ok: true })
        if (!isCode(code)) return json(400, { error: 'bad-code' })
        const doc = await store.read(code)
        return doc ? json(200, doc) : json(404, { error: 'not-found' })
      }
      if (request.method === 'POST') {
        const body = await readBody(request)
        if (body instanceof Response) return body
        const at = now()
        for (let attempt = 0; attempt < 5; attempt++) {
          const code = newCode()
          if (await store.create(code, JSON.stringify(body.data), at)) return json(201, { code, rev: 1, updatedAt: at })
        }
        return json(500, { error: 'no-free-code' })
      }
      if (request.method === 'PUT') {
        const body = await readBody(request)
        if (body instanceof Response) return body
        if (!isCode(body.code) || !Number.isInteger(body.baseRev)) return json(400, { error: 'bad-request' })
        const at = now()
        const out = await store.update(body.code, body.baseRev as number, JSON.stringify(body.data), at)
        if (out.kind === 'missing') return json(404, { error: 'not-found' })
        if (out.kind === 'conflict') return json(409, out.current)
        return json(200, { rev: out.rev, updatedAt: at })
      }
      return json(405, { error: 'method-not-allowed' })
    } catch (error) {
      console.error('[sync] request failed', error)
      return json(500, { error: 'server' })
    }
  }
}

// ---------- Vercel entry ----------

let cached: SyncStore | null | undefined
function storeFromEnv(): SyncStore | null {
  if (cached !== undefined) return cached
  // names used by the Upstash integration on Vercel (KV_*) and by Upstash itself
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  cached = url && token ? upstashStore(url, token) : null
  return cached
}

const handle = createSyncHandler(storeFromEnv)
export const GET = (request: Request) => handle(request)
export const POST = (request: Request) => handle(request)
export const PUT = (request: Request) => handle(request)
