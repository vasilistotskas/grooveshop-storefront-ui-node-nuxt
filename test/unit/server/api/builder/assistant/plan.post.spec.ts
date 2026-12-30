import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '~~/server/api/builder/assistant/plan.post'
import { callGatewayAssistant } from '~~/server/utils/builderAssistant'
import { BUILDER_REFERENCE_CAPS } from '~~/shared/constants/builderAssistant'
import plan from '~~/test/fixtures/gateway/builderPlan.json'
import { BUILDER_STAFF_TOKEN, signInBuilderStaff } from '~~/test/helpers/builderStaff'
import { backend, callRoute } from '~~/test/helpers/nitro'
import { log, setRuntimeConfig } from '~~/test/helpers/nitro/runtime'

/**
 * The route hands a design to the gateway's plan endpoint and its answer
 * back. The gateway is a real HTTP server, as in `assistant.post.spec.ts`.
 */
const route = '/api/builder/assistant/plan'
const SECRET = 'ΜΥΣΤΙΚΟ-ΣΧΕΔΙΟ'
const PLAN = {
  documentKey: 'page:about',
  mode: 'plan',
  message: 'Διάβασε το σχέδιο',
  references: { images: [{ mediaType: 'image/png', data: 'iVBORw0KGgo=' }], html: `<h1>${SECRET}</h1>`, textsAreMine: false },
  locale: 'el',
}
const STREAM = `event: plan\ndata: ${JSON.stringify(plan)}\n\nevent: done\ndata: {}\n\n`

let gateway: Server
let seen: { url?: string, headers: IncomingMessage['headers'], body: string } | undefined
let closed: boolean
let answer: (response: ServerResponse) => void
let baseUrl: string

beforeEach(async () => {
  seen = undefined
  closed = false
  answer = (response) => {
    response.writeHead(200, { 'Content-Type': 'text/event-stream' })
    response.end(STREAM)
  }
  gateway = createServer((request, response) => {
    const chunks: Buffer[] = []
    response.on('close', () => {
      closed = !response.writableFinished
    })
    request.on('data', chunk => chunks.push(chunk))
    request.on('end', () => {
      seen = { url: request.url, headers: request.headers, body: Buffer.concat(chunks).toString('utf8') }
      answer(response)
    })
  })
  await new Promise<void>(resolve => gateway.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${(gateway.address() as AddressInfo).port}`
  setRuntimeConfig({ agentGatewayUrl: baseUrl })
})

afterEach(async () => {
  setRuntimeConfig({ agentGatewayUrl: 'http://gateway.test' })
  gateway.closeAllConnections()
  await new Promise(resolve => gateway.close(resolve))
})

const send = (cookie: string | undefined, body: unknown = PLAN, extra: { declaredLength?: number | null, headers?: Record<string, string> } = {}) =>
  callRoute(handler, { route, method: 'POST', body, ...extra, headers: { ...(cookie ? { cookie } : {}), ...extra.headers } })

describe('POST /api/builder/assistant/plan', () => {
  it('asks the gateway\'s plan endpoint as the store, with the editor\'s own token, and answers its stream unchanged, in no cache', async () => {
    const response = await send(await signInBuilderStaff())

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/event-stream')
    expect(response.headers.get('cache-control')).toBe('private, no-store, no-transform')
    expect(response.body).toBe(STREAM)
    expect(seen!.url).toBe('/builder/assistant/plan')
    expect(seen!.headers.host).toBe('shop.test')
    expect(seen!.headers.authorization).toBe(`StaffBearer ${BUILDER_STAFF_TOKEN}`)
    expect(JSON.parse(seen!.body)).toEqual(PLAN)
  })

  it('passes the gateway\'s refusal of a design through', async () => {
    answer = (response) => {
      response.writeHead(400, { 'Content-Type': 'application/json' })
      response.end('{"error":"Το αρχείο HTML της αναφοράς δεν διαβάζεται.","code":"reference_rejected"}')
    }

    const response = await send(await signInBuilderStaff())

    expect(response.status).toBe(400)
    expect(response.body).toEqual({ error: 'Το αρχείο HTML της αναφοράς δεν διαβάζεται.', code: 'reference_rejected' })
  })

  it('refuses whoever is not staff, and calls nobody', async () => {
    const response = await send(undefined)

    expect(response.status).toBe(401)
    expect(seen).toBeUndefined()
    expect(backend.requests).toHaveLength(0)
  })

  it.each([
    ['a turn of the conversation', { ...PLAN, mode: 'change' }],
    ['no design', { ...PLAN, references: undefined }],
    ['a design of nothing', { ...PLAN, references: { images: [], html: '', textsAreMine: false } }],
    ['a picture of a kind the gateway does not read', { ...PLAN, references: { ...PLAN.references, images: [{ mediaType: 'image/webp', data: 'AAAA' }] } }],
    ['no page', { ...PLAN, documentKey: 'about' }],
  ])('refuses %s, and repeats and logs nothing of the design', async (_what, body) => {
    const response = await send(await signInBuilderStaff(), body)

    expect(response.status).toBe(400)
    expect(seen).toBeUndefined()
    expect(JSON.stringify(response.body)).not.toContain(SECRET)
    expect(JSON.stringify(Object.values(log).flatMap(method => vi.isMockFunction(method) ? method.mock.calls : []))).not.toContain(SECRET)
  })

  it.each([
    ['by the length it declares', { declaredLength: BUILDER_REFERENCE_CAPS.bodyBytes + 1 }, PLAN],
    ['by the bytes it sends, whatever it declares', { declaredLength: 100 }, JSON.stringify({ ...PLAN, filler: 'y'.repeat(BUILDER_REFERENCE_CAPS.bodyBytes) })],
  ])('refuses a body over the gateway\'s cap %s', async (_how, extra, body) => {
    const response = await send(await signInBuilderStaff(), body, extra)

    expect(response.status).toBe(413)
    expect(seen).toBeUndefined()
  })

  it('takes a design at every cap at once', async () => {
    const data = 'A'.repeat(BUILDER_REFERENCE_CAPS.imageBytes / 3 * 4)
    const largest = { ...PLAN, references: { images: Array.from({ length: BUILDER_REFERENCE_CAPS.images }, () => ({ mediaType: 'image/png', data })), html: 'x'.repeat(BUILDER_REFERENCE_CAPS.htmlBytes), textsAreMine: true } }

    const response = await send(await signInBuilderStaff(), largest)

    expect(response.status).toBe(200)
    expect(seen!.body.length).toBe(JSON.stringify(largest).length)
  })
})

describe('leaving while the design is read', () => {
  const call = (signal: AbortSignal) => callGatewayAssistant({ path: '/builder/assistant/plan', baseUrl, host: 'shop.test', headers: {}, body: '{}', signal })

  beforeEach(() => {
    answer = (response) => {
      response.writeHead(200, { 'Content-Type': 'text/event-stream' })
      response.write('event: tool\ndata: {"name":"propose_page_plan","status":"running"}\n\n')
    }
  })

  it.each([
    ['the request is aborted', async (_response: Response, leave: AbortController) => leave.abort()],
    ['the answer is no longer read', async (response: Response) => response.body!.cancel()],
  ])('ends the gateway\'s own when %s', async (_how, go) => {
    const leave = new AbortController()
    const response = await call(leave.signal)
    expect(closed).toBe(false)

    await go(response, leave)

    await vi.waitFor(() => expect(closed).toBe(true))
  })
  it('ends its own answer quietly, and fails it when the gateway is the one to cut it off', async () => {
    const leave = new AbortController()
    const left = await call(leave.signal)
    const read = left.text()
    leave.abort()
    expect(await read).toBe('event: tool\ndata: {"name":"propose_page_plan","status":"running"}\n\n')

    const cut = await call(new AbortController().signal)
    const lost = cut.text()
    gateway.closeAllConnections()
    await expect(lost).rejects.toThrow()
  })
})
