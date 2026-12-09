import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/shipping/cart.get'
import { zGetCartShippingResponse } from '~~/shared/openapi/zod.gen'
import { backend, callRoute, testSession } from '~~/test/helpers/nitro'

/**
 * GET /api/shipping/cart: Django's cheapest delivery of the visitor's cart as
 * it is, the cart's "Μεταφορικά από X". The request names the cart the way
 * every cart route does, and the answer is that cart's alone.
 */

const route = '/api/shipping/cart'
const CART_UUID = '6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f'

const answer = { estimate: { countryCode: 'GR', price: 1.99, currency: 'EUR', free: false } }

describe('GET /api/shipping/cart', () => {
  it('uses response fixtures the generated schema accepts', () => {
    expect(zGetCartShippingResponse.safeParse(answer).success).toBe(true)
    expect(zGetCartShippingResponse.safeParse({ estimate: null }).success).toBe(true)
  })

  it('asks Django for a guest\'s cart by the UUID their session carries, as the caller\'s store', async () => {
    backend.reply(answer)

    const response = await callRoute(handler, {
      route,
      url: route,
      headers: { 'cookie': `cart-id=${CART_UUID}`, 'x-forwarded-host': 'evil.example' },
    })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(answer)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/shipping/cart')
    expect(backend.lastRequest.headers.get('x-cart-id')).toBe(CART_UUID)
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('shop.test')
  })

  it('names a signed-in shopper\'s cart to Django by their access token', async () => {
    testSession.set({ secure: { accessToken: 'knox-1' } })
    backend.reply(answer)

    await callRoute(handler, { route, url: route })

    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
    expect(backend.lastRequest.headers.has('x-cart-id')).toBe(false)
  })

  it('answers 422 when the estimate drifts from the contract', async () => {
    backend.reply({ estimate: { ...answer.estimate, price: 'cheap' } })

    const response = await callRoute(handler, { route, url: route })

    expect(response.status).toBe(422)
  })
})
