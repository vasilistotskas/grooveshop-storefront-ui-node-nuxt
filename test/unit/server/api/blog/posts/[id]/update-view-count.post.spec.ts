import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/blog/posts/[id]/update-view-count.post'
import { getCartSession } from '~~/server/utils/cartSession'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, createRequestEvent, jsonResponse, testSession, useStorage } from '~~/test/helpers/nitro'

/**
 * POST /api/blog/posts/[id]/update-view-count: counts a post view once
 * per session, for a reader who has one, and answers 204 with no body
 * (nobody reads it); how often one visitor may count is Django's to say.
 */

const route = '/api/blog/posts/:id/update-view-count'

/** Django's answer once it stops sending the post (django #1004). */
const counted = () => jsonResponse(undefined, 204)

const view = (id = '3', ip = '203.0.113.9') => callRoute(handler, {
  route,
  url: `/api/blog/posts/${id}/update-view-count`,
  method: 'POST',
  headers: { 'cf-connecting-ip': ip },
})

describe('POST /api/blog/posts/[id]/update-view-count', () => {
  it('counts the view at Django and remembers it in the reader\'s session', async () => {
    testSession.set({ cartId: '11111111-1111-4111-8111-111111111111' })
    backend.reply(counted())

    const response = await view()

    expect(response.status).toBe(204)
    expect(response.body).toBeUndefined()
    expect(backend.lastRequest.method).toBe('POST')
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/blog/post/3/update_view_count')
    expect(testSession.data.viewedPosts).toEqual(['3'])
  })

  // On a store without customer accounts a session from before the
  // switch-off still holds an identity Django refuses and a stale cart id.
  // This write seals the session as it read it at the start of the request,
  // so it can reach the browser AFTER the page that dropped the identity and
  // a newer cart write: it must carry neither back.
  it('carries no stale identity or cart id back on a store without customer accounts', async () => {
    const CART_A = '11111111-1111-4111-8111-111111111111'
    const CART_B = '22222222-2222-4222-8222-222222222222'
    const tenant = validTenantConfig('shop.test')
    const accountsOff = { tenant: { ...tenant, features: { ...tenant.features, customerAccounts: false } } }
    testSession.set({ user: { id: 7 }, secure: { sessionToken: 'st', accessToken: 'at' }, cartId: CART_A })
    backend.reply(counted())

    await callRoute(handler, {
      route,
      url: '/api/blog/posts/3/update-view-count',
      method: 'POST',
      context: accountsOff,
    })

    expect(testSession.data).toEqual({ viewedPosts: ['3'] })
    // The cart write that landed before it set `cart-id=B`: the next
    // request names B, not the stale A.
    const next = createRequestEvent({ context: accountsOff, headers: { cookie: `cart-id=${CART_B}` } })
    expect((await getCartSession(next)).cartId).toBe(CART_B)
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

  it('does not count a post twice in one session', async () => {
    testSession.set({ viewedPosts: ['3'] })

    const response = await view()

    expect(response.status).toBe(204)
    expect(response.body).toBeUndefined()
    expect(backend.requests).toEqual([])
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

  it('rejects a non-numeric post id', async () => {
    const response = await view('abc')

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })
})
