import { IncomingMessage } from 'node:http'
import { Socket } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import plugin from '~~/server/plugins/render-budget'
import { backendFetchFor } from '~~/server/utils/backendFetch'
import { djangoAgent, pageReadAgent } from '~~/server/utils/djangoAgent'
import { CACHED_ANSWER_MS, COUNT_LIMIT_MS, FILE_READ_LIMIT_MS, READ_LIMIT_MS, RENDER_BUDGET_MS, WRITE_LIMIT_MS } from '~~/server/utils/djangoLimits'
import { startRenderBudget } from '~~/server/utils/renderBudget'
import { backend, log } from '~~/test/helpers/nitro'
import { backendFetch } from '~~/test/helpers/nitro/runtime'

const API = 'http://backend.test/api/v1'
const django = () => backendFetchFor({ tenantHost: 'webside.gr' })

/** The limits asked for, each a hundred times shorter than it says. */
const limits: number[] = []

beforeEach(() => {
  limits.length = 0
  const timeout = AbortSignal.timeout.bind(AbortSignal)
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
    limits.push(ms)
    return timeout(ms / 100)
  })
})

/** A Django that accepts the call and never answers: only the caller's own signal ends it. */
const neverAnswers = (_input: unknown, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
  const { signal } = init!
  if (signal!.aborted) return reject(signal!.reason)
  signal!.addEventListener('abort', () => reject(signal!.reason))
})

/** A Django that sends its headers and half a body. */
const stopsHalfWay = async (_input: unknown, init?: RequestInit) => new Response(new ReadableStream({
  start(controller) {
    controller.enqueue(new TextEncoder().encode('{"half":'))
    init!.signal!.addEventListener('abort', () => controller.error(init!.signal!.reason))
  },
}), { headers: { 'content-type': 'application/json' } })

describe('a call to Django', () => {
  it.each([
    ['a read', {}, READ_LIMIT_MS, pageReadAgent],
    ['a read that says so', { method: 'get' }, READ_LIMIT_MS, pageReadAgent],
    ['a write', { method: 'POST', body: {} }, WRITE_LIMIT_MS, djangoAgent],
    ['a deletion', { method: 'DELETE' }, WRITE_LIMIT_MS, djangoAgent],
    ['a file someone asked for', { timeout: FILE_READ_LIMIT_MS }, FILE_READ_LIMIT_MS, djangoAgent],
    ['a view counted', { method: 'POST', timeout: COUNT_LIMIT_MS }, COUNT_LIMIT_MS, djangoAgent],
  ])('gives %s its own limit, and a page\'s reads connections no other call holds', async (_name, options, limit, dispatcher) => {
    backend.reply({ ok: true })

    await django()(`${API}/x`, options as object)

    expect(limits).toEqual([limit])
    expect(backendFetch.mock.calls[0]![1]).toHaveProperty('dispatcher', dispatcher)
  })

  it.each([['never answers', neverAnswers], ['stops half way', stopsHalfWay]])('fails with 504 when Django %s, asked once and named in the log', async (_name, hang) => {
    backendFetch.mockImplementation(hang)

    await expect(django()(`${API}/order/7?uuid=secret`)).rejects.toMatchObject({ status: 504, statusText: 'Gateway Timeout' })

    expect(backend.requests).toHaveLength(1)
    expect(log.warn).toHaveBeenCalledExactlyOnceWith({
      action: 'django:timeout', method: 'GET', path: '/api/v1/order/7', waitedMs: expect.any(Number), store: 'webside.gr',
    })
  })

  it('never sends a write again', async () => {
    backendFetch.mockImplementation(neverAnswers)
    vi.mocked(AbortSignal.timeout).mockReturnValue(AbortSignal.abort(new DOMException('', 'TimeoutError')))

    await expect(django()(`${API}/order`, { method: 'POST', body: {} })).rejects.toMatchObject({ status: 504 })

    expect(backend.requests).toHaveLength(1)
  })

  it('asks again after a dropped connection, within the time of the first try', async () => {
    backend.failOnce()
    backend.replyOnce({ ok: true })

    expect(await django()(`${API}/x`)).toEqual({ ok: true })

    expect(backend.requests).toHaveLength(2)
    expect(limits).toEqual([READ_LIMIT_MS])
  })

  it('ends with the caller\'s own signal too, which is no time-out', async () => {
    backendFetch.mockImplementation(neverAnswers)

    await expect(django()(`${API}/x`, { signal: AbortSignal.abort() })).rejects.toMatchObject({ status: undefined, cause: { name: 'AbortError' } })
    expect(log.warn).not.toHaveBeenCalled()
  })

  it('answers as Django did: the status, the headers, an empty body', async () => {
    backend.reply(new Response(null, { status: 204, headers: { 'x-kept': 'yes' } }))

    const response = await django().raw(`${API}/x`, { method: 'DELETE' })

    expect([response.status, response.headers.get('x-kept'), response._data]).toEqual([204, 'yes', undefined])
  })
})

describe('server/plugins/render-budget', () => {
  const visit = { method: 'GET', node: { req: new IncomingMessage(new Socket()) } }
  const never = new Promise<string>(() => {})

  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  /** Nitro's app. Its handler, for a visit, spends `spent` ms and then calls its own `/api` in-process, which answers `answer`. */
  function app(answer: Promise<string>, { renders = true, spent = 0, method = 'GET', path = '/api/x' } = {}) {
    let render = () => {}
    const { h3App } = plugged({
      h3App: { handler: async (event: any): Promise<unknown> => {
        if (event !== visit) return answer
        if (renders) render()
        vi.setSystemTime(Date.now() + spent)
        return h3App.handler({ method, path, node: { req: {} } })
      } },
      hooks: { hook: (_name: string, callback: () => void) => {
        render = callback
      } },
    })
    return h3App
  }
  function plugged(nitroApp: any) {
    plugin(nitroApp)
    return nitroApp
  }
  /** What became of `visit` after `ms`: its answer, its error's status, or `waiting`. */
  async function after(ms: number, visited: Promise<unknown>) {
    const outcome = visited.catch(error => error.status)
    await vi.advanceTimersByTimeAsync(ms)
    return Promise.race([outcome, Promise.resolve('waiting')])
  }

  it.each([
    ['on arrival', 0, RENDER_BUDGET_MS],
    ['late', RENDER_BUDGET_MS - 1_000, 1_000],
    // One out of the cache still gets there.
    ['once the time is up', RENDER_BUDGET_MS * 2, CACHED_ANSWER_MS],
  ])('stops a page waiting for what it asked %s, counted from its arrival', async (_name, spent, left) => {
    const { handler } = app(never, { spent })

    expect(await after(left - 1, handler(visit))).toBe('waiting')
    expect(await after(left, handler(visit))).toBe(504)
  })

  it('stops waiting for the checkout\'s quote, a read that is a POST', async () => {
    expect(await after(RENDER_BUDGET_MS, app(never, { method: 'POST', path: '/api/cart/quote?x=1' }).handler(visit))).toBe(504)
  })

  it.each([
    ['starts no read once the time is up', 'GET', '/x', RENDER_BUDGET_MS, 504],
    ['starts one until then', 'GET', '/x', RENDER_BUDGET_MS - 1, 'asked'],
    ['asks for no quote either', 'POST', '/cart/quote', RENDER_BUDGET_MS, 504],
    ['still sends a write', 'POST', '/cart', RENDER_BUDGET_MS, 'asked'],
  ])('%s', async (_name, method, path, spent, outcome) => {
    backend.reply(() => 'asked')
    const rendering = { h3App: { handler: async () => {
      startRenderBudget()
      vi.setSystemTime(Date.now() + spent)
      return django()(`${API}${path}`, { method: method as 'GET' })
    } }, hooks: { hook: () => {} } }

    expect(await plugged(rendering).h3App.handler(visit).catch((error: { status: number }) => error.status)).toBe(outcome)
    expect(backend.requests).toHaveLength(outcome === 'asked' ? 1 : 0)
    expect(log.warn).not.toHaveBeenCalled()
  })

  it('hands on an answer in time, and leaves no timer behind', async () => {
    expect(await app(Promise.resolve('answer')).handler(visit)).toBe('answer')
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each([
    ['a write', { method: 'POST' }],
    ['a request that renders no page: a sitemap reads for as long as it has pages', { renders: false }],
  ])('never gives up on %s', async (_name, options) => {
    expect(await after(RENDER_BUDGET_MS * 10, app(never, options).handler(visit))).toBe('waiting')
  })
})
