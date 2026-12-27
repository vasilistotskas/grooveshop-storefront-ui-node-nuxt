import { afterEach, describe, expect, it, vi } from 'vitest'
import handler from '~~/server/api/shipping/product/[product_id].get'
import { backend, cacheOptionsOf, callRoute, createTestEvent, jsonResponse } from '~~/test/helpers/nitro'
import { makeProductShipping, makeProductShippingEstimate } from '~~/test/fixtures/productShipping'

const route = '/api/shipping/product/:product_id'
const priced = makeProductShipping()

describe('GET /api/shipping/product/[product_id]', () => {
  it('asks Django what shipping one product costs, on the request\'s store', async () => {
    backend.reply(priced)

    const response = await callRoute(handler, {
      route,
      url: '/api/shipping/product/2',
      headers: { 'x-forwarded-host': 'evil.example' },
    })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(priced)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/shipping/product/2')
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('shop.test')
  })

  it('passes on a product Django has no price for', async () => {
    backend.reply(makeProductShipping(null))

    const response = await callRoute(handler, { route, url: '/api/shipping/product/2' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(makeProductShipping(null))
  })

  it('rejects a non-numeric product id without calling the backend', async () => {
    const response = await callRoute(handler, { route, url: '/api/shipping/product/two' })

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  it('propagates Django\'s 404 for a missing or inactive product', async () => {
    backend.reply(jsonResponse({ detail: 'Not found.' }, 404))

    const response = await callRoute(handler, { route, url: '/api/shipping/product/2' })

    expect(response.status).toBe(404)
  })

  it('answers 422 when the backend payload drifts from the contract', async () => {
    backend.reply({ estimate: { countryCode: 'GR' } })

    const response = await callRoute(handler, { route, url: '/api/shipping/product/2' })

    expect(response.status).toBe(422)
  })

  // Django's shipping, products, promotions and categories surfaces purge `shipping.product`.
  it('is cached per store and product under the name Django purges', async () => {
    const { name, getKey } = cacheOptionsOf(handler)
    const keyFor = (productId: string) => getKey!(createTestEvent({
      url: `/api/shipping/product/${productId}`,
      context: { params: { product_id: productId } },
    }))

    expect(name).toBe('shipping.product')
    const base = await keyFor('2')
    expect(base.startsWith('shop.test__el__shipping-product:2')).toBe(true)
    expect(await keyFor('3')).not.toBe(base)
  })

  // The answer's date holds only until `estimatedDeliveryValidUntil`: an entry past
  // its `maxAge` is never replayed while it refreshes.
  it('keeps an answer five minutes and never serves it stale', () => {
    const { maxAge, staleMaxAge, swr } = cacheOptionsOf(handler)

    expect({ maxAge, staleMaxAge, swr }).toEqual({ maxAge: 300, staleMaxAge: undefined, swr: false })
  })

  // Django cuts its own max-age at `estimatedDeliveryValidUntil`; Nitro keeps an
  // entry `maxAge` whatever it holds, so an answer whose date runs out first is
  // not stored, and the first request past the cutoff reaches Django.
  describe('an answer whose date holds for less than the cache keeps it', () => {
    afterEach(() => {
      vi.useRealTimers()
    })
    const datedUntil = (validUntil: string) => makeProductShipping(makeProductShippingEstimate({
      estimatedDelivery: '2026-12-17',
      estimatedDeliveryValidUntil: validUntil,
    }))

    it('is answered no-store when its date stops holding within five minutes', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-14T11:56:00Z'))
      backend.reply(datedUntil('2026-12-14T14:00:00+02:00'))

      const response = await callRoute(handler, { route, url: '/api/shipping/product/2' })

      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
    })

    // The route states nothing then: Nitro's cached handler stores the answer
    // and writes its own `max-age` (the harness runs the handler alone).
    it('leaves the caching to the cache when its date holds longer', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-12-14T11:54:59Z'))
      backend.reply(datedUntil('2026-12-14T14:00:00+02:00'))

      const response = await callRoute(handler, { route, url: '/api/shipping/product/2' })

      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBeNull()
    })
  })
})
