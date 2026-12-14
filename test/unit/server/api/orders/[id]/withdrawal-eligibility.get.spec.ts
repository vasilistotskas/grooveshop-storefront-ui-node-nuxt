import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/orders/[id]/withdrawal-eligibility.get'
import { makeWithdrawalEligibility } from '~~/test/fixtures/withdrawal'
import { backend, callRoute, jsonResponse, testSession } from '~~/test/helpers/nitro'

/** GET /api/orders/:id/withdrawal-eligibility: what the owner can still withdraw. */

function read(id: number | string = 3) {
  return callRoute(handler, {
    route: '/api/orders/:id/withdrawal-eligibility',
    url: `/api/orders/${id}/withdrawal-eligibility`,
  })
}

describe('GET /api/orders/:id/withdrawal-eligibility', () => {
  it('asks Django as the signed-in owner', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    const eligibility = makeWithdrawalEligibility()
    backend.reply(eligibility)

    const response = await read()

    expect(response.status).toBe(200)
    expect(response.body).toEqual(eligibility)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/order/3/withdrawal-eligibility')
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
  })

  it('refuses a visitor who is not signed in, without calling Django', async () => {
    const response = await read()

    expect(response.status).toBe(401)
    expect(backend.requests).toEqual([])
  })

  it('refuses a malformed order id without calling Django', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })

    const response = await read('abc')

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  it('passes Django\'s 404 body through', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    const body = { detail: 'No order with these details can be withdrawn from.', code: 'withdrawal_not_available' }
    backend.reply(jsonResponse(body, 404))

    const response = await read()

    expect(response.status).toBe(404)
    expect(response.body).toEqual(body)
  })
})
