import { describe, expect, it } from 'vitest'
import { formatCode, normalizeCode } from '../src/features/sync/code.ts'
import { CODE_ALPHABET, createSyncHandler, isCode, memoryStore, randomCode, upstashStore } from './sync.ts'

const URL_BASE = 'https://app.test/api/sync'
const send = (method: string, body?: unknown, query = '') =>
  new Request(`${URL_BASE}${query}`, { method, body: body === undefined ? undefined : JSON.stringify(body) })

function handlerWith(codes: string[]) {
  const store = memoryStore()
  return createSyncHandler(() => store, { now: () => 42, newCode: () => codes.shift() ?? 'ZZZZ9999' })
}

describe('codes', () => {
  it('generates 8 characters from the unambiguous alphabet', () => {
    for (let i = 0; i < 50; i++) expect(isCode(randomCode())).toBe(true)
    expect(CODE_ALPHABET).not.toMatch(/[ILOU]/)
  })

  it('reads what people type the way the server writes it', () => {
    expect(normalizeCode(' k7q2-mx9p ')).toBe('K7Q2MX9P')
    expect(normalizeCode('K7Q2 MXOP')).toBe('K7Q2MX0P')
    expect(normalizeCode('1L1I-0000')).toBe('11110000')
    expect(normalizeCode('K7Q2-MX9')).toBeNull()
    expect(normalizeCode('K7Q2-MX9U')).toBeNull()
    expect(formatCode('K7Q2MX9P')).toBe('K7Q2-MX9P')
    for (let i = 0; i < 50; i++) {
      const code = randomCode()
      expect(normalizeCode(formatCode(code))).toBe(code)
    }
  })
})

describe('sync handler', () => {
  it('creates a code, reads it back and refuses a stale write', async () => {
    const store = memoryStore()
    const handle = createSyncHandler(() => store, { now: () => 42, newCode: () => 'AAAA0000' })

    const created = await handle(send('POST', { data: { stats: {} } }))
    expect(created.status).toBe(201)
    expect(await created.json()).toEqual({ code: 'AAAA0000', rev: 1, updatedAt: 42 })

    const read = await handle(send('GET', undefined, '?code=AAAA0000'))
    expect(await read.json()).toEqual({ rev: 1, updatedAt: 42, data: { stats: {} } })

    const ok = await handle(send('PUT', { code: 'AAAA0000', baseRev: 1, data: { stats: { q: 1 } } }))
    expect(await ok.json()).toEqual({ rev: 2, updatedAt: 42 })

    const stale = await handle(send('PUT', { code: 'AAAA0000', baseRev: 1, data: { stats: {} } }))
    expect(stale.status).toBe(409)
    expect(await stale.json()).toEqual({ rev: 2, updatedAt: 42, data: { stats: { q: 1 } } })
  })

  it('picks another code when one is taken', async () => {
    const handle = handlerWith(['AAAA0000', 'AAAA0000', 'BBBB1111'])
    const codeOf = async () => ((await (await handle(send('POST', { data: {} }))).json()) as { code: string }).code
    expect(await codeOf()).toBe('AAAA0000')
    expect(await codeOf()).toBe('BBBB1111')
    expect((await handle(send('GET'))).status).toBe(200)
  })

  it('answers clearly for unknown codes, bad input and missing storage', async () => {
    const handle = handlerWith([])
    expect((await handle(send('GET', undefined, '?code=ZZZZ9999'))).status).toBe(404)
    expect((await handle(send('GET', undefined, '?code=nope'))).status).toBe(400)
    expect((await handle(send('PUT', { code: 'ZZZZ9999', baseRev: 1, data: {} }))).status).toBe(404)
    expect((await handle(send('PUT', { code: 'ZZZZ9999', baseRev: 'x', data: {} }))).status).toBe(400)
    expect((await handle(send('POST', { data: [1] }))).status).toBe(400)
    expect((await handle(new Request(URL_BASE, { method: 'POST', body: '{' }))).status).toBe(400)
    expect((await handle(send('POST', { data: { big: 'x'.repeat(1_000_001) } }))).status).toBe(413)
    expect((await handle(send('DELETE'))).status).toBe(405)
    const off = createSyncHandler(() => null)
    expect((await off(send('GET'))).status).toBe(503)
  })
})

describe('upstash store', () => {
  function fakeUpstash(results: unknown[]) {
    const calls: unknown[][] = []
    const fetchFn = async (_url: string, init: RequestInit) => {
      calls.push(JSON.parse(String(init.body)) as unknown[])
      expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok')
      return new Response(JSON.stringify({ result: results.shift() }), { status: 200 })
    }
    return { store: upstashStore('https://redis.test', 'tok', fetchFn), calls }
  }

  it('reads a document from its hash', async () => {
    const { store, calls } = fakeUpstash([['rev', '3', 'updatedAt', '9', 'data', '{"a":1}']])
    expect(await store.read('AAAA0000')).toEqual({ rev: 3, updatedAt: 9, data: { a: 1 } })
    expect(calls[0]).toEqual(['HGETALL', 'hcm202:sync:AAAA0000'])
  })

  it('maps the scripts results to outcomes', async () => {
    const { store, calls } = fakeUpstash([1, 4, -1, -2, ['rev', '5', 'updatedAt', '1', 'data', '{}']])
    expect(await store.create('AAAA0000', '{}', 1)).toBe(true)
    expect(calls[0].slice(0, 1)).toEqual(['EVAL'])
    expect(calls[0].slice(2, 4)).toEqual([1, 'hcm202:sync:AAAA0000'])
    expect(await store.update('AAAA0000', 3, '{}', 1)).toEqual({ kind: 'ok', rev: 4 })
    expect(await store.update('AAAA0000', 3, '{}', 1)).toEqual({ kind: 'missing' })
    expect(await store.update('AAAA0000', 3, '{}', 1)).toEqual({ kind: 'conflict', current: { rev: 5, updatedAt: 1, data: {} } })
  })

  it('surfaces Upstash errors', async () => {
    const store = upstashStore('https://redis.test', 'tok', async () => new Response(JSON.stringify({ error: 'WRONGPASS' }), { status: 401 }))
    await expect(store.read('AAAA0000')).rejects.toThrow('WRONGPASS')
  })
})
