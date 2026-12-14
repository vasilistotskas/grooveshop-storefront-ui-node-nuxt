import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/orders/withdrawal/index.post'
import { makeWithdrawal } from '~~/test/fixtures/withdrawal'
import { backend, callRoute, jsonResponse, testSession } from '~~/test/helpers/nitro'

/** POST /api/orders/withdrawal: send a withdrawal statement. */

const KEY = '0b8e2d1c-5f6a-4c3e-9d7a-1e2f3a4b5c6d'
const STATEMENT = {
  orderId: 3,
  email: 'maria@example.com',
  key: KEY,
  fullName: 'Μαρία Παπαδοπούλου',
  lines: [{ item: 11, quantity: 1 }],
}

function send(body: Record<string, unknown> = STATEMENT) {
  return callRoute(handler, {
    route: '/api/orders/withdrawal',
    url: '/api/orders/withdrawal',
    method: 'POST',
    body,
  })
}

describe('POST /api/orders/withdrawal', () => {
  it('sends a guest\'s statement with no token and returns what Django recorded', async () => {
    const recorded = makeWithdrawal()
    backend.reply(jsonResponse(recorded, 201))

    const response = await send()

    expect(response.status).toBe(200)
    expect(response.body).toEqual(recorded)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/order/withdrawal')
    expect(backend.lastRequest.method).toBe('POST')
    // The reason is never required: Django is sent an empty one.
    expect(backend.lastRequest.body).toEqual({ ...STATEMENT, reason: '' })
    expect(backend.lastRequest.headers.get('authorization')).toBeNull()
  })

  it('forwards a signed-in owner\'s token, with no email', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    backend.reply(jsonResponse(makeWithdrawal(), 201))
    const { email: _email, ...owned } = STATEMENT

    await send({ ...owned, reason: 'Άλλαξα γνώμη' })

    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
    expect(backend.lastRequest.body).toEqual({ ...owned, reason: 'Άλλαξα γνώμη' })
  })

  it('answers 401 to an owner\'s statement whose session ended, without calling Django', async () => {
    const { email: _email, ...owned } = STATEMENT

    const response = await send(owned)

    expect(response.status).toBe(401)
    expect(backend.requests).toEqual([])
  })

  it('sends a guest\'s statement without the session of someone signed in', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    backend.reply(jsonResponse(makeWithdrawal(), 201))

    await send()

    expect(backend.lastRequest.headers.get('authorization')).toBeNull()
  })

  it.each([
    [400, { lines: ['Too many.'], code: 'withdrawal_quantity_exceeded' }],
    [404, { detail: 'No order with these details can be withdrawn from.', code: 'withdrawal_not_available' }],
  ])('passes Django\'s %i body through', async (status, body) => {
    backend.reply(jsonResponse(body, status))

    const response = await send()

    expect(response.status).toBe(status)
    expect(response.body).toEqual(body)
  })

  it.each([
    ['no key', { ...STATEMENT, key: undefined }],
    ['a key that is no UUID', { ...STATEMENT, key: 'once' }],
    ['no name', { ...STATEMENT, fullName: '' }],
    ['a quantity of 0', { ...STATEMENT, lines: [{ item: 11, quantity: 0 }] }],
    ['a reason over 1000 characters', { ...STATEMENT, reason: 'α'.repeat(1001) }],
  ])('refuses %s without calling Django', async (_label, body) => {
    const response = await send(body)

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })
})
