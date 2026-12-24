import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/cart/checkout-reminder.delete'
import { backend, callRoute, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

/** DELETE /api/cart/checkout-reminder: the guest unticked the reminder box. */

const route = '/api/cart/checkout-reminder'
const CART_UUID = '6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f'

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('DELETE /api/cart/checkout-reminder', () => {
  it('withdraws the consent held for the session cart', async () => {
    backend.reply(new Response(null, { status: 204 }))

    const response = await callRoute(handler, {
      route,
      url: route,
      method: 'DELETE',
      headers: { cookie: `cart-id=${CART_UUID}` },
    })

    expect(response.status).toBe(204)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/cart/checkout-reminder')
    expect(backend.lastRequest.method).toBe('DELETE')
    expect(backend.lastRequest.headers.get('x-cart-id')).toBe(CART_UUID)
  })
})
