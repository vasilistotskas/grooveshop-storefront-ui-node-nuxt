/**
 * Agent-built carts hand the shopper `/cart/claim?uuid=<cart-uuid>`.
 * The route has Django take that cart into the shopper's session
 * (`POST /cart/claim`), keeps the cart it answers with and sends the
 * shopper to /cart. Any failure redirects to /cart WITHOUT touching the
 * session, so a bad link never clobbers a real cart.
 *
 * The session is h3's real sealed cookie; `sessionCartId` reads back what
 * the response set, the way the shopper's next request would.
 */
import { describe, expect, it } from 'vitest'
import handler from '~~/server/routes/cart/claim.get'
import { CART_NOTICE_COOKIE, CART_NOTICE_COOKIE_MAX_AGE } from '~~/shared/constants/cartNotice'
import { useCartSession } from '~~/server/utils/cartSession'
import { makeCart } from '~~/test/fixtures/cart'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, createRequestEvent, jsonResponse, loggerOf } from '~~/test/helpers/nitro'
import type { RouteResponse } from '~~/test/helpers/nitro'

const route = '/cart/claim'
const CLAIMED = '11111111-1111-4111-8111-111111111111'
const MERGED = '22222222-2222-4222-8222-222222222222'
const EXISTING = '33333333-3333-4333-8333-333333333333'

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

/** Django's answer to a claim. */
const claimed = (cart: Parameters<typeof makeCart>[0], merged = false) => ({ cart: makeCart(cart), merged })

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
  it('claims the link\'s cart for the shopper\'s own session, keeps it and redirects to /cart', async () => {
    backend.reply(claimed({ uuid: CLAIMED }))

    const response = await claim(`?uuid=${CLAIMED}`, `cart-id=${EXISTING}`)

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/cart')
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/cart/claim')
    expect(backend.lastRequest.method).toBe('POST')
    expect(backend.lastRequest.body).toEqual({ uuid: CLAIMED })
    // The shopper's own cart, so Django can keep what is in it.
    expect(backend.lastRequest.headers.get('x-cart-id')).toBe(EXISTING)
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('shop.test')
    expect(await sessionCartId(response, `cart-id=${EXISTING}`)).toBe(CLAIMED)
    expect(response.logger.fields).toMatchObject({ cart: { claimed: CLAIMED, merged: false } })
  })

  it('hands what Django says once of the cart on to the page it leads to', async () => {
    const mergeWarning = 'Κάποια προϊόντα έμειναν εκτός.'
    const notices = (response: RouteResponse) => response.headers.getSetCookie().filter(cookie => cookie.startsWith(`${CART_NOTICE_COOKIE}=`))
    backend.reply(claimed({ uuid: MERGED, mergeWarning }, true))

    const [notice, ...more] = notices(await claim(`?uuid=${CLAIMED}`, `cart-id=${EXISTING}`))
    expect(more).toEqual([])
    const [value, ...attributes] = notice!.split('; ')
    expect(decodeURIComponent(value!.slice(CART_NOTICE_COOKIE.length + 1))).toBe(mergeWarning)
    // The page reads it, so it is not HttpOnly.
    expect(attributes.toSorted()).toEqual([`Max-Age=${CART_NOTICE_COOKIE_MAX_AGE}`, 'Path=/', 'SameSite=Lax', 'Secure'])

    backend.reply(claimed({ uuid: MERGED }, true))
    expect(notices(await claim(`?uuid=${CLAIMED}`))).toEqual([])
  })

  it('keeps the cart Django answers with, the account\'s for a signed-in shopper', async () => {
    backend.reply(claimed({ uuid: MERGED, user: 7 }, true))

    const response = await claim(`?uuid=${CLAIMED}`)

    expect(await sessionCartId(response)).toBe(MERGED)
    expect(loggerOf(response.event).fields).toMatchObject({ cart: { claimed: MERGED, merged: true } })
  })

  it('redirects to /cart without calling the backend or touching the session on a store without the cart', async () => {
    backend.reply(claimed({ uuid: CLAIMED }))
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

  it('keeps the existing cart when the claimed one is unknown to the backend', async () => {
    backend.reply(jsonResponse({ detail: 'Not found.', code: 'cart_not_found' }, 404))
    const cookie = `cart-id=${EXISTING}`

    const response = await claim(`?uuid=${CLAIMED}`, cookie)

    expect(response.headers.get('location')).toBe('/cart')
    expect(await sessionCartId(response, cookie)).toBe(EXISTING)
  })

  it('sends the shopper to the cart page in the language the link names', async () => {
    backend.reply(claimed({ uuid: CLAIMED }))

    const response = await claim(`?locale=en&uuid=${CLAIMED}`)

    expect(response.headers.get('location')).toBe('/en/cart')
    expect(await sessionCartId(response)).toBe(CLAIMED)
  })

  it.each([
    ['the default locale', 'el'],
    ['a locale the store does not serve', 'de'],
    ['a value that is no locale', '../admin'],
  ])('sends the shopper to the unprefixed cart page for %s', async (_label, locale) => {
    backend.reply(claimed({ uuid: CLAIMED }))

    const response = await claim(`?locale=${encodeURIComponent(locale)}&uuid=${CLAIMED}`)

    expect(response.headers.get('location')).toBe('/cart')
  })

  it('keeps the language when the claim fails', async () => {
    const response = await claim('?locale=en&uuid=not-a-uuid')

    expect(response.headers.get('location')).toBe('/en/cart')
    expect(backend.requests).toEqual([])
  })

  it('keeps the existing cart when the backend answers with something that is not a claim', async () => {
    backend.reply(makeCart({ uuid: CLAIMED }))
    const cookie = `cart-id=${EXISTING}`

    const response = await claim(`?uuid=${CLAIMED}`, cookie)

    expect(response.headers.get('location')).toBe('/cart')
    expect(await sessionCartId(response, cookie)).toBe(EXISTING)
  })
})
