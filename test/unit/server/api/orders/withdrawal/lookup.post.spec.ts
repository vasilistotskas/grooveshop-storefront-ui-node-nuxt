import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/orders/withdrawal/lookup.post'
import { makeWithdrawalEligibility } from '~~/test/fixtures/withdrawal'
import { backend, callRoute, jsonResponse, testSession } from '~~/test/helpers/nitro'

/** POST /api/orders/withdrawal/lookup: what a guest's order is still open to. */

function lookup(body: Record<string, unknown> = { orderId: 3, email: 'maria@example.com' }) {
  return callRoute(handler, {
    route: '/api/orders/withdrawal/lookup',
    url: '/api/orders/withdrawal/lookup',
    method: 'POST',
    body,
  })
}

describe('POST /api/orders/withdrawal/lookup', () => {
  it('asks Django for the order and returns its open lines', async () => {
    const eligibility = makeWithdrawalEligibility({ deadline: null })
    backend.reply(eligibility)

    const response = await lookup()

    expect(response.status).toBe(200)
    expect(response.body).toEqual(eligibility)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/order/withdrawal/lookup')
    expect(backend.lastRequest.method).toBe('POST')
    expect(backend.lastRequest.body).toEqual({ orderId: 3, email: 'maria@example.com' })
  })

  // An account's order never opens by email, so the signed-in shopper's
  // token has nothing to do here.
  it('sends no token, signed in or not', async () => {
    testSession.set({ secure: { accessToken: 'knox-1' } })
    backend.reply(makeWithdrawalEligibility())

    await lookup()

    expect(backend.lastRequest.headers.get('authorization')).toBeNull()
  })

  it.each([
    [404, { detail: 'No order with these details can be withdrawn from.', code: 'withdrawal_not_available' }],
    [429, { detail: 'Request was throttled.', code: 'throttled' }],
  ])('passes Django\'s %i body through', async (status, body) => {
    backend.reply(jsonResponse(body, status))

    const response = await lookup()

    expect(response.status).toBe(status)
    expect(response.body).toEqual(body)
  })

  it.each([
    ['no email', { orderId: 3 }],
    ['an address that is none', { orderId: 3, email: 'maria' }],
    ['no order number', { email: 'maria@example.com' }],
    ['order number 0', { orderId: 0, email: 'maria@example.com' }],
  ])('refuses %s without calling Django', async (_label, body) => {
    const response = await lookup(body)

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  it('refuses an answer that is not an eligibility', async () => {
    backend.reply({ lines: 'all of them' })

    const response = await lookup()

    expect(response.status).toBe(422)
  })
})
