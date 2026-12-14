import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/orders/[id]/withdrawals.get'
import { makeWithdrawal } from '~~/test/fixtures/withdrawal'
import { backend, callRoute, jsonResponse, testSession } from '~~/test/helpers/nitro'

/** GET /api/orders/:id/withdrawals: the statements the owner sent. */

function read(id: number | string = 3) {
  return callRoute(handler, {
    route: '/api/orders/:id/withdrawals',
    url: `/api/orders/${id}/withdrawals`,
  })
}

describe('GET /api/orders/:id/withdrawals', () => {
  it('asks Django as the signed-in owner', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    const statements = [makeWithdrawal()]
    backend.reply(statements)

    const response = await read()

    expect(response.status).toBe(200)
    expect(response.body).toEqual(statements)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/order/3/withdrawals')
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
  })

  it('refuses a visitor who is not signed in, without calling Django', async () => {
    const response = await read()

    expect(response.status).toBe(401)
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
