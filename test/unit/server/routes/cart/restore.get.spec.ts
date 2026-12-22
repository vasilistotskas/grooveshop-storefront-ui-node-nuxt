/**
 * A guest's checkout reminder links to `/cart/restore/<cart-uuid>`, with
 * the language prefix of the store's other pages. The route has Django take
 * the cart back into the shopper's session and shows the cart page, saying
 * whether what they already had joined it; a link to a cart that is gone
 * changes nothing.
 */
import { describe, expect, it } from 'vitest'
import prefixed from '~~/server/routes/[locale]/cart/restore/[uuid].get'
import unprefixed from '~~/server/routes/cart/restore/[uuid].get'
import { useCartSession } from '~~/server/utils/cartSession'
import { makeCart } from '~~/test/fixtures/cart'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, createRequestEvent, jsonResponse } from '~~/test/helpers/nitro'
import type { RouteResponse } from '~~/test/helpers/nitro'

const CART = '11111111-1111-4111-8111-111111111111'
const EXISTING = '33333333-3333-4333-8333-333333333333'

const restore = (handler: typeof unprefixed, route: string, url: string, cookie?: string) => callRoute(handler, {
  route,
  url,
  headers: cookie ? { cookie } : {},
  context: { tenant: validTenantConfig('shop.test', { availableLocales: ['el', 'en'] }) },
})

const followEl = (uuid: string, cookie?: string) =>
  restore(unprefixed, '/cart/restore/:uuid', `/cart/restore/${uuid}`, cookie)

const followEn = (uuid: string) =>
  restore(prefixed, '/:locale/cart/restore/:uuid', `/en/cart/restore/${uuid}`)

/** Django's answer to a claim of the reminded cart. */
const claimed = (uuid: string, merged = false) => ({ cart: makeCart({ uuid }), merged })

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

describe('GET /cart/restore/<uuid>', () => {
  it.each([
    ['shows the cart page saying it was kept', CART, false, '/cart?recovered=1'],
    ['keeps the shopper\'s own cart, saying the saved one was added to it', EXISTING, true, '/cart?recovered=merged'],
    ['keeps the shopper\'s own cart, saying nothing was added, when the reminded one is gone', EXISTING, false, '/cart?recovered=1'],
  ])('takes the reminded cart back and %s', async (_what, kept, merged, location) => {
    backend.reply(claimed(kept, merged))

    const response = await followEl(CART, `cart-id=${EXISTING}`)

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe(location)
    expect(backend.lastRequest.body).toEqual({ uuid: CART })
    expect(backend.lastRequest.headers.get('x-cart-id')).toBe(EXISTING)
    expect(await sessionCartId(response, `cart-id=${EXISTING}`)).toBe(kept)
  })

  it('keeps the language of the link', async () => {
    backend.reply(claimed(CART))

    const response = await followEn(CART)

    expect(response.headers.get('location')).toBe('/en/cart?recovered=1')
    expect(await sessionCartId(response)).toBe(CART)
  })

  it('leaves the shopper\'s cart alone when the reminded one is gone and theirs is empty', async () => {
    backend.reply(jsonResponse({ detail: 'Not found.', code: 'cart_not_found' }, 404))
    const cookie = `cart-id=${EXISTING}`

    const response = await followEl(CART, cookie)

    expect(response.headers.get('location')).toBe('/cart')
    expect(await sessionCartId(response, cookie)).toBe(EXISTING)
  })
})
