import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/giftcard/check.post'
import { backend, callRoute, jsonResponse, testSession } from '~~/test/helpers/nitro'

/**
 * POST /api/giftcard/check: a card's balance, asked with the visitor's cart
 * named, so what the cart's own unpaid order holds of the card counts as
 * available (Django reads the cart from `X-Cart-Id` or the shopper's token).
 */
const route = '/api/giftcard/check'
const CART_UUID = '6f1c1d8e-2a4b-4c3d-9e8f-0a1b2c3d4e5f'
const body = { code: 'GC-TEST-0001' }
const CARD = { code: 'GC-TEST-0001', balance: 30, currency: 'EUR', expiresAt: null, isRedeemable: true }

const check = (headers: Record<string, string> = {}) => callRoute(handler, { route, method: 'POST', body, headers })

describe('POST /api/giftcard/check', () => {
  it('names a guest\'s cart to Django', async () => {
    backend.reply(CARD)

    const response = await check({ cookie: `cart-id=${CART_UUID}` })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(CARD)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/giftcard/check')
    expect(backend.lastRequest.body).toEqual(body)
    expect(backend.lastRequest.headers.get('x-cart-id')).toBe(CART_UUID)
    expect(backend.lastRequest.headers.has('authorization')).toBe(false)
  })

  it('names a signed-in shopper\'s cart by their access token', async () => {
    testSession.set({ secure: { accessToken: 'knox-1' } })
    backend.reply(CARD)

    await check()

    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
    expect(backend.lastRequest.headers.has('x-cart-id')).toBe(false)
  })

  it('returns Django\'s refusal of a code as it is', async () => {
    const refusal = { detail: 'Άγνωστη δωροκάρτα.', code: 'gift_card_unknown' }
    backend.reply(jsonResponse(refusal, 400))

    const response = await check()

    expect(response.status).toBe(400)
    expect(response.body).toEqual(refusal)
  })
})
