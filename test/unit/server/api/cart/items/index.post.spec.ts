/**
 * POST /api/cart/items: the add-to-cart proxy. It forwards what Django's
 * `CartItemCreateRequest` accepts, including the write-only `attribution`
 * (the tab's first-touch order source), and refuses an attribution that
 * would fail Django's own validation before calling it. It answers with the
 * cart Django returns beside the line, so the client sets it and does not
 * load the cart a second time.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/cart/items/index.post'
import { makeCart, makeCartItem } from '~~/test/fixtures/cart'
import cookieControl from '#cookie-control-options'
import { getAllCookieIdsString } from '~~/runtime/cookies/methods'
import { validTenantConfig, storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, setRuntimeConfig, serveStore } from '~~/test/helpers/nitro'

const route = '/api/cart/items'
const CART_UUID = '6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f'

/** What Django answers an add with: the line, as `CartItem`, and the cart it sits in. */
const createdLine = () => ({
  ...makeCartItem(),
  cartId: CART_UUID,
  cart: makeCart({ uuid: CART_UUID }),
})

const add = (body: unknown) => callRoute(handler, { route, url: route, method: 'POST', body })

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('POST /api/cart/items', () => {
  it('answers with the cart Django returned beside the line, not the line', async () => {
    const created = createdLine()
    backend.reply(created)

    const response = await add({ product: 4, quantity: 2 })

    expect(response.body).toEqual(JSON.parse(JSON.stringify(created.cart)))
    expect(backend.requests).toHaveLength(1)
  })

  it('answers 422 when the answer carries no cart: the contract requires it', async () => {
    const { cart: _cart, ...line } = createdLine()
    backend.reply(line)

    const response = await add({ product: 4, quantity: 2 })

    expect(response.status).toBe(422)
  })

  it('forwards the captured attribution to Django with the line', async () => {
    backend.reply(createdLine())
    const attribution = { utmSource: 'newsletter', clickIds: ['gclid'], landingPath: '/p/4' }

    const response = await add({ product: 4, quantity: 2, attribution })

    expect(response.status).toBe(200)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/cart/item')
    expect(backend.lastRequest.body).toEqual({ product: 4, quantity: 2, attribution })
  })

  it('forwards a line without attribution as it is', async () => {
    backend.reply(createdLine())

    await add({ product: 4, quantity: 2 })

    expect(backend.lastRequest.body).toEqual({ product: 4, quantity: 2 })
  })

  it('refuses a click id Django does not know, without calling it', async () => {
    const response = await add({ product: 4, attribution: { clickIds: ['not-a-click-id'] } })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })
})

/** The AddToCart Django reports to Meta rides this request (`browseEventHeaders`). */
describe('POST /api/cart/items and Meta\'s server-side AddToCart', () => {
  const EVENT_ID = 'b7c1f0a2d94e4f6b8a1c3e5d7f9a0b12'

  it.each([
    ['adds the visitor\'s consent and event id', 'ncc_e=n~ad_storage', ['granted', EVENT_ID, 'shared-secret']],
    // The secret is on every call to Django; without consent it reports nothing.
    ['adds no consent or event id without ad consent', 'ncc_e=n', [null, null, 'shared-secret']],
  ])('%s', async (_label, enabled, expected) => {
    setRuntimeConfig({ cachePurgeToken: 'shared-secret' })
    backend.reply(createdLine())

    const response = await callRoute(handler, {
      route,
      url: route,
      method: 'POST',
      body: { product: 4, quantity: 2 },
      headers: {
        'cookie': `ncc_c=${getAllCookieIdsString(cookieControl)}; ncc_s=Meta; ${enabled}`,
        'x-meta-event-id': EVENT_ID,
      },
      context: { tenant: validTenantConfig('shop.test', { metaPixelId: '123' }) },
    })

    expect(response.status).toBe(200)
    expect(['x-consent-ads', 'x-meta-event-id', 'x-internal-token']
      .map(name => backend.lastRequest.headers.get(name))).toEqual(expected)
  })
})
