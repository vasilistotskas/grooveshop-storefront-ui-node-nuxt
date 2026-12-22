/**
 * Agent-built carts hand the shopper `/cart/claim?uuid=<cart-uuid>`.
 * The route adopts that guest cart into the browser session and sends
 * the shopper to /cart. Any failure redirects to /cart WITHOUT touching
 * the session, so a bad or replayed link never clobbers a real cart.
 *
 * The session is h3's real sealed cookie; `sessionCartId` reads back what
 * the response set, the way the shopper's next request would.
 */
import { describe, expect, it } from 'vitest'
import handler from '~~/server/routes/cart/claim.get'
import { useCartSession } from '~~/server/utils/cartSession'
import { makeCart } from '~~/test/fixtures/cart'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, createRequestEvent, jsonResponse, loggerOf, testSession } from '~~/test/helpers/nitro'
import type { RouteResponse } from '~~/test/helpers/nitro'

const route = '/cart/claim'
const CLAIMED = '11111111-1111-4111-8111-111111111111'
const MERGED = '22222222-2222-4222-8222-222222222222'
const EXISTING = '33333333-3333-4333-8333-333333333333'

/** Django's answer to a claim: the cart the shopper goes on with. */
const claimed = (uuid: string, { merged = false, user = null }: { merged?: boolean, user?: number | null } = {}) =>
  ({ cart: makeCart({ uuid, user }), merged })

/**
 * The route on a store whose `cart` feature is `cart`, as the tenant
 * payload carries it, serving Greek and English.
 */
const claim = (query: string, cookie?: string, cart = true) => callRoute(handler, {
  route,
  url: `${route}${query}`,
  headers: { 'x-forwarded-host': 'evil.example', ...(cookie ? { cookie } : {}) },
  context: {
    tenant: validTenantConfig('shop.test', {
      features: { ...validTenantConfig('shop.test').features, cart },
      availableLocales: ['el', 'en'],
    }),
  },
})

/** The cart id a follow-up request carrying the response's cookies would see. */
async function sessionCartId(response: RouteResponse, cookie = ''): Promise<string | undefined> {
  const jar = new Map(cookie.split('; ').filter(Boolean).map(pair => pair.split('=') as [string, string]))
  for (const set of response.headers.getSetCookie()) {
    const [pair = ''] = set.split(';')
    const index = pair.indexOf('=')
    jar.set(pair.slice(0, index), pair.slice(index + 1))
  }
  const next = createRequestEvent({ headers: { cookie: [...jar].map(([name, value]) => `${name}=${value}`).join('; ') } })
  return (await useCartSession(next).getSession()).cartId
}

describe('GET /cart/claim', () => {
  it('claims the link\'s cart as the shopper\'s own session, adopts the answer and redirects to /cart', async () => {
    backend.reply(claimed(CLAIMED))

    const response = await claim(`?uuid=${CLAIMED}`, `cart-id=${EXISTING}`)

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/cart')
    const sent = backend.lastRequest
    expect(sent.path).toBe('http://backend.test/api/v1/cart/claim')
    expect(sent.method).toBe('POST')
    expect(sent.body).toEqual({ uuid: CLAIMED })
    // Django puts the two together, so it has to be told which is theirs.
    expect(sent.headers.get('x-cart-id')).toBe(EXISTING)
    expect(sent.headers.get('x-forwarded-host')).toBe('shop.test')
    expect(await sessionCartId(response, `cart-id=${EXISTING}`)).toBe(CLAIMED)
    expect(response.logger.fields).toMatchObject({ cart: { claimed: CLAIMED, merged: false } })
  })

  it('has the cart page say when the shopper\'s own cart was added', async () => {
    backend.reply(claimed(CLAIMED, { merged: true }))

    const response = await claim(`?uuid=${CLAIMED}`, `cart-id=${EXISTING}`)

    expect(response.headers.get('location')).toBe('/cart?merged=1')
  })

  it('keeps a signed-in shopper on the account cart the claim answers with', async () => {
    testSession.set({ secure: { accessToken: 'knox-1' } })
    backend.reply(claimed(MERGED, { user: 7 }))

    const response = await claim(`?uuid=${CLAIMED}`)

    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
    expect(await sessionCartId(response)).toBe(MERGED)
    expect(loggerOf(response.event).fields).toMatchObject({ cart: { claimed: MERGED } })
  })

  it('redirects to /cart without calling the backend or touching the session on a store without the cart', async () => {
    backend.reply(claimed(CLAIMED))
    const cookie = `cart-id=${EXISTING}`

    const response = await claim(`?uuid=${CLAIMED}`, cookie, false)

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/cart')
    expect(backend.requests).toEqual([])
    expect(await sessionCartId(response, cookie)).toBe(EXISTING)
  })

  it.each([
    ['a malformed uuid', '?uuid=not-a-uuid'],
    ['no uuid', ''],
  ])('redirects to /cart without calling the backend or touching the session for %s', async (_label, query) => {
    const cookie = `cart-id=${EXISTING}`

    const response = await claim(query, cookie)

    expect(response.headers.get('location')).toBe('/cart')
    expect(backend.requests).toEqual([])
    expect(response.headers.getSetCookie()).toEqual([])
    expect(await sessionCartId(response, cookie)).toBe(EXISTING)
  })

  it('keeps the existing cart when the claimed one is gone', async () => {
    backend.reply(jsonResponse({ detail: 'Cart not found', code: 'cart_not_found' }, 404))
    const cookie = `cart-id=${EXISTING}`

    const response = await claim(`?uuid=${CLAIMED}`, cookie)

    expect(response.headers.get('location')).toBe('/cart')
    expect(await sessionCartId(response, cookie)).toBe(EXISTING)
  })

  it('sends the shopper to the cart page in the language the link names', async () => {
    backend.reply(claimed(CLAIMED))

    const response = await claim(`?locale=en&uuid=${CLAIMED}`)

    expect(response.headers.get('location')).toBe('/en/cart')
    expect(await sessionCartId(response)).toBe(CLAIMED)
  })

  it.each([
    ['the default locale', 'el'],
    ['a locale the store does not serve', 'de'],
    ['a value that is no locale', '../admin'],
  ])('sends the shopper to the unprefixed cart page for %s', async (_label, locale) => {
    backend.reply(claimed(CLAIMED))

    const response = await claim(`?locale=${encodeURIComponent(locale)}&uuid=${CLAIMED}`)

    expect(response.headers.get('location')).toBe('/cart')
  })

  it('keeps the language when the claim fails', async () => {
    const response = await claim('?locale=en&uuid=not-a-uuid')

    expect(response.headers.get('location')).toBe('/en/cart')
    expect(backend.requests).toEqual([])
  })

  it('keeps the existing cart when the backend answers with something that is not a claim', async () => {
    backend.reply({ cart: { uuid: CLAIMED }, merged: false })
    const cookie = `cart-id=${EXISTING}`

    const response = await claim(`?uuid=${CLAIMED}`, cookie)

    expect(response.headers.get('location')).toBe('/cart')
    expect(await sessionCartId(response, cookie)).toBe(EXISTING)
  })
})
