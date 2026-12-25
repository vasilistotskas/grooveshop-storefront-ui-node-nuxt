import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '~~/server/api/blog/posts/[id]/update-view-count.post'
import { NOTE_LIMIT_MS } from '~~/server/utils/noteInTime'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, jsonResponse, testSession, useStorage, serveStore } from '~~/test/helpers/nitro'

/**
 * POST /api/blog/posts/[id]/update-view-count: counts a post view once
 * a day for a reader who has a session or a cart, and answers 204 with no body
 * (nobody reads it); how often one visitor may count is Django's to say.
 */

const route = '/api/blog/posts/:id/update-view-count'

/** Django's answer once it stops sending the post (django #1004). */
const counted = () => jsonResponse(undefined, 204)

const view = (id = '3', ip = '203.0.113.9', cookie?: string) => callRoute(handler, {
  route,
  url: `/api/blog/posts/${id}/update-view-count`,
  method: 'POST',
  headers: { 'cf-connecting-ip': ip, ...(cookie && { cookie }) },
})

beforeEach(() => {
  serveStore(storeWithFeatures())
})
afterEach(() => {
  vi.useRealTimers()
})

describe('POST /api/blog/posts/[id]/update-view-count', () => {
  it('counts the view at Django', async () => {
    backend.reply(counted())

    const response = await view()

    expect(response.status).toBe(204)
    expect(response.body).toBeUndefined()
    expect(backend.lastRequest.method).toBe('POST')
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/blog/post/3/update_view_count')
  })

  it.each([
    ['session', () => testSession.set({ user: { id: 7 } }), undefined],
    ['cart', () => {}, 'cart-id=11111111-1111-4111-8111-111111111111'],
  ])('counts a post once for a reader known by their %s, writing no cookie', async (_by, arrive, cookie) => {
    arrive()
    backend.reply(counted())

    const answers = [await view('3', undefined, cookie), await view('3', undefined, cookie), await view('4', undefined, cookie)]

    expect(answers.map(answer => answer.status)).toEqual([204, 204, 204])
    expect(backend.requests.map(request => request.path)).toEqual([
      'http://backend.test/api/v1/blog/post/3/update_view_count',
      'http://backend.test/api/v1/blog/post/4/update_view_count',
    ])
    expect(answers.flatMap(answer => answer.headers.getSetCookie())).toEqual([])
  })

  it('answers 204 with no body while Django still sends the post, without reading it', async () => {
    // Today's Django answers with the post; the route must not validate a
    // body nobody reads (a post short of the schema fails nothing).
    backend.reply({ id: 3, viewCount: 8 })

    const response = await view()

    expect(response.status).toBe(204)
    expect(response.body).toBeUndefined()
  })

  it('counts a reader without a session and gives them none', async () => {
    backend.reply(counted())

    const response = await view()

    expect(response.status).toBe(204)
    expect(testSession.minted).toBe(0)
    expect(testSession.data).toEqual({})
  })

  it('counts the view at Django as the visitor, not as this pod', async () => {
    // Django throttles view counting per caller: a bare $fetch reaches it
    // as this pod and puts every anonymous reader in one bucket.
    backend.reply(counted())

    await view('3', '198.51.100.4')

    expect(backend.lastRequest.headers.get('x-real-ip')).toBe('198.51.100.4')
  })

  it('leaves the per-visitor limit to Django and relays its 429', async () => {
    // Django's ViewCountThrottle budgets view counting per visitor, for
    // products and posts alike; a second counter here only disagreed
    // with it.
    backend.reply(jsonResponse({ detail: 'Request was throttled.' }, 429))

    const response = await view()

    expect(response.status).toBe(429)
    expect(await useStorage('cache').getKeys('rate')).toEqual([])
  })

  it('counts a view Django refused the next time', async () => {
    const cart = 'cart-id=11111111-1111-4111-8111-111111111111'
    backend.replyOnce(jsonResponse({ detail: 'Request was throttled.' }, 429))
    backend.reply(counted())

    expect((await view('3', undefined, cart)).status).toBe(429)
    expect((await view('3', undefined, cart)).status).toBe(204)
    expect(backend.requests).toHaveLength(2)
  })

  it('counts the view when the storage never answers, without waiting for it', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.spyOn(useStorage(), 'hasItem').mockImplementation(() => new Promise(() => {}))
    vi.spyOn(useStorage(), 'setItem').mockImplementation(() => new Promise(() => {}))
    backend.reply(counted())
    let status: number | undefined
    void view('3', undefined, 'cart-id=11111111-1111-4111-8111-111111111111').then(answer => status = answer.status)

    await vi.advanceTimersByTimeAsync(2 * NOTE_LIMIT_MS)

    expect(status).toBe(204)
    expect(backend.requests).toHaveLength(1)
  })

  it('rejects a non-numeric post id', async () => {
    const response = await view('abc')

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })
})
