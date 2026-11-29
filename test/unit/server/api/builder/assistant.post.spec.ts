import { createServer } from 'node:http'
import type { IncomingMessage, Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/builder/assistant.post'
import { BUILDER_ASSISTANT_BODY_MAX_BYTES, BUILDER_ASSISTANT_HISTORY_MAX } from '~~/shared/constants/builderAssistant'
import { BUILDER_STAFF_TOKEN, signInBuilderStaff } from '~~/test/helpers/builderStaff'
import { backend, callRoute } from '~~/test/helpers/nitro'
import { setRuntimeConfig } from '~~/test/helpers/nitro/runtime'

/**
 * The route puts the editor's ask in front of the agent gateway and hands the
 * answer back as it comes. The gateway here is a real HTTP server, because
 * what matters is on the wire: the `Host` it resolves the store from, the
 * token, and the body.
 */
const route = '/api/builder/assistant'

const ASK = {
  documentKey: 'template:home',
  document: { draft: { sections: { hero: { type: 'hero_banner@2', settings: { heading: 'Γεια' } } }, order: ['hero'] }, i18n: {} },
  nodeId: 'hero',
  mode: 'change',
  message: 'Πιο σύντομο',
  history: [],
  locale: 'el',
}

interface Seen {
  method?: string
  url?: string
  headers: IncomingMessage['headers']
  body: string
}

let gateway: Server
let seen: Seen | undefined
let answer: (response: import('node:http').ServerResponse) => void

beforeEach(async () => {
  seen = undefined
  answer = (response) => {
    response.writeHead(200, { 'Content-Type': 'text/event-stream' })
    response.end('event: delta\ndata: {"text":"Γεια"}\n\nevent: done\ndata: {}\n\n')
  }
  gateway = createServer((request, response) => {
    const chunks: Buffer[] = []
    request.on('data', chunk => chunks.push(chunk))
    request.on('end', () => {
      seen = { method: request.method, url: request.url, headers: request.headers, body: Buffer.concat(chunks).toString('utf8') }
      answer(response)
    })
  })
  await new Promise<void>(resolve => gateway.listen(0, '127.0.0.1', resolve))
  setRuntimeConfig({ agentGatewayUrl: `http://127.0.0.1:${(gateway.address() as AddressInfo).port}` })
})

afterEach(async () => {
  setRuntimeConfig({ agentGatewayUrl: 'http://gateway.test' })
  await new Promise(resolve => gateway.close(resolve))
})

const ask = (cookie: string | undefined, body: unknown = ASK, headers: Record<string, string> = {}) =>
  callRoute(handler, { route, method: 'POST', headers: { ...(cookie ? { cookie } : {}), ...headers }, body })

describe('POST /api/builder/assistant', () => {
  it('calls the gateway as the store, with the editor\'s own token, and answers its stream unchanged', async () => {
    const cookie = await signInBuilderStaff()

    const response = await ask(cookie)

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/event-stream')
    expect(response.headers.get('cache-control')).toBe('private, no-store, no-transform')
    expect(response.body).toBe('event: delta\ndata: {"text":"Γεια"}\n\nevent: done\ndata: {}\n\n')
    expect(seen).toMatchObject({ method: 'POST', url: '/builder/assistant' })
    // The Host the store is resolved from, never the gateway's own address.
    expect(seen!.headers.host).toBe('shop.test')
    expect(seen!.headers.authorization).toBe(`StaffBearer ${BUILDER_STAFF_TOKEN}`)
    expect(JSON.parse(seen!.body)).toEqual(ASK)
    expect(backend.requests).toHaveLength(1)
  })

  it('passes a refusal before the stream through with its status and body', async () => {
    const cookie = await signInBuilderStaff()
    answer = (response) => {
      response.writeHead(403, { 'Content-Type': 'application/json' })
      response.end('{"error":"used up","code":"budget_exhausted","resetsAt":"2026-12-01T00:00:00+02:00"}')
    }

    const response = await ask(cookie)

    expect(response.status).toBe(403)
    expect(response.body).toEqual({ error: 'used up', code: 'budget_exhausted', resetsAt: '2026-12-01T00:00:00+02:00' })
  })

  it('passes the wait of a rate limit on', async () => {
    const cookie = await signInBuilderStaff()
    answer = (response) => {
      response.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '30' })
      response.end('{"code":"rate_limited","error":"slow down"}')
    }

    const response = await ask(cookie)

    expect(response.status).toBe(429)
    expect(response.headers.get('retry-after')).toBe('30')
  })

  it('never forwards the body of a gateway fault', async () => {
    const cookie = await signInBuilderStaff()
    answer = (response) => {
      response.writeHead(500, { 'Content-Type': 'text/plain' })
      response.end('panic: secret internals')
    }

    const response = await ask(cookie)

    expect(response.status).toBe(500)
    expect(JSON.stringify(response.body)).not.toContain('secret internals')
  })

  it('passes the gateway\'s documented 503 unavailable through, and drops any other 503 body', async () => {
    const cookie = await signInBuilderStaff()
    answer = (response) => {
      response.writeHead(503, { 'Content-Type': 'application/json' })
      response.end('{"error":"try later","code":"unavailable"}')
    }

    const documented = await ask(cookie)

    expect(documented.status).toBe(503)
    expect(documented.body).toEqual({ error: 'try later', code: 'unavailable' })

    answer = (response) => {
      response.writeHead(503, { 'Content-Type': 'application/json' })
      response.end('{"error":"redis at 10.0.0.4 refused","code":"internal"}')
    }

    const other = await ask(cookie)

    expect(other.status).toBe(503)
    expect(JSON.stringify(other.body)).not.toContain('10.0.0.4')
  })

  it('answers a 503 whose body is cut off, and never hangs on it', async () => {
    const cookie = await signInBuilderStaff()
    answer = (response) => {
      response.writeHead(503, { 'Content-Type': 'application/json' })
      response.write('{"error":"try')
      response.destroy()
    }

    const response = await ask(cookie)

    // The cut is the request's own error as often as the body's: either way it is a refusal, never a hang or an unhandled rejection.
    expect([502, 503]).toContain(response.status)
    expect(JSON.stringify(response.body ?? '')).not.toContain('try')
  })

  it('answers 502 when the gateway cannot be reached', async () => {
    const cookie = await signInBuilderStaff()
    await new Promise(resolve => gateway.close(resolve))

    const response = await ask(cookie)

    expect(response.status).toBe(502)
  })

  it('refuses a request without a staff session, and calls nobody', async () => {
    const response = await ask(undefined)

    expect(response.status).toBe(401)
    expect(seen).toBeUndefined()
    expect(backend.requests).toHaveLength(0)
  })

  it.each([
    ['ideas without a node', { ...ASK, mode: 'ideas', nodeId: null }],
    ['an empty message', { ...ASK, message: '   ' }],
    ['a mode it does not know', { ...ASK, mode: 'rewrite' }],
    ['no document', { ...ASK, document: undefined }],
    ['a node id that is not one', { ...ASK, nodeId: 'a b' }],
    ['more history than a conversation holds', { ...ASK, history: Array.from({ length: BUILDER_ASSISTANT_HISTORY_MAX + 1 }, () => ({ role: 'user', text: 'x' })) }],
  ])('refuses %s before it reaches the gateway', async (_name, body) => {
    const cookie = await signInBuilderStaff()

    const response = await ask(cookie, body)

    expect(response.status).toBe(400)
    expect(seen).toBeUndefined()
  })

  describe('a body over the cap', () => {
    const OVER = BUILDER_ASSISTANT_BODY_MAX_BYTES + 1
    const padded = (bytes: number) => JSON.stringify({ ...ASK, message: 'x', filler: 'y'.repeat(bytes) })

    it('is refused by its declared length before any byte is read', async () => {
      const cookie = await signInBuilderStaff()

      const response = await callRoute(handler, { route, method: 'POST', headers: { cookie }, body: ASK, declaredLength: OVER })

      expect(response.status).toBe(413)
      expect(seen).toBeUndefined()
    })

    it('is refused when it declares a small length and sends more', async () => {
      const cookie = await signInBuilderStaff()

      const response = await callRoute(handler, { route, method: 'POST', headers: { cookie }, body: padded(OVER), declaredLength: 120 })

      expect(response.status).toBe(413)
      expect(seen).toBeUndefined()
    })

    it('is refused when it declares no length at all (chunked)', async () => {
      const cookie = await signInBuilderStaff()

      const response = await callRoute(handler, { route, method: 'POST', headers: { cookie, 'transfer-encoding': 'chunked' }, body: padded(OVER), declaredLength: null })

      expect(response.status).toBe(413)
      expect(seen).toBeUndefined()
    })
  })

  it('still takes a valid body under the cap, whatever length it declares', async () => {
    const cookie = await signInBuilderStaff()

    const response = await callRoute(handler, { route, method: 'POST', headers: { cookie }, body: ASK, declaredLength: 3 })

    expect(response.status).toBe(200)
    expect(JSON.parse(seen!.body)).toEqual(ASK)
  })

  it('answers 400 for a body that is not JSON', async () => {
    const cookie = await signInBuilderStaff()

    const response = await callRoute(handler, { route, method: 'POST', headers: { cookie }, body: '{"documentKey":' })

    expect(response.status).toBe(400)
    expect(seen).toBeUndefined()
  })
})
