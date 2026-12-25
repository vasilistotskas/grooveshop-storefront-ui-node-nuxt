import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/giftcard/withdrawal/index.post'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { makeGiftCardWithdrawal } from '~~/test/fixtures/withdrawal'
import { backend, callRoute, jsonResponse, serveStore, testSession } from '~~/test/helpers/nitro'

/** POST /api/giftcard/withdrawal: send a withdrawal statement for a gift card purchase. */

const STATEMENT = {
  purchaseId: 12,
  email: 'maria@example.com',
  key: '0b8e2d1c-5f6a-4c3e-9d7a-1e2f3a4b5c6d',
  fullName: 'Μαρία Παπαδοπούλου',
}
const { email: _email, ...OWNED } = STATEMENT

const send = (body: Record<string, unknown> = STATEMENT) =>
  callRoute(handler, { route: '/api/giftcard/withdrawal', url: '/api/giftcard/withdrawal', method: 'POST', body })

// The right to withdraw outlives the selling of gift cards.
beforeEach(() => {
  serveStore(storeWithFeatures(['giftCards']))
})

describe('POST /api/giftcard/withdrawal', () => {
  it('sends a guest\'s statement without the session of someone signed in, on a store that sells no cards any more', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    const recorded = makeGiftCardWithdrawal()
    backend.reply(jsonResponse(recorded, 201))

    const response = await send()

    expect(response.status).toBe(200)
    expect(response.body).toEqual(recorded)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/giftcard/withdrawal')
    expect(backend.lastRequest.method).toBe('POST')
    expect(backend.lastRequest.body).toEqual({ ...STATEMENT, reason: '' })
    expect(backend.lastRequest.headers.get('authorization')).toBeNull()
  })

  it('forwards the signed-in buyer\'s token, with no email', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    backend.reply(jsonResponse(makeGiftCardWithdrawal(), 201))

    await send({ ...OWNED, reason: 'Άλλαξα γνώμη' })

    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
    expect(backend.lastRequest.body).toEqual({ ...OWNED, reason: 'Άλλαξα γνώμη' })
  })

  it('answers 401 to a statement with no email whose session ended, without calling Django', async () => {
    const response = await send(OWNED)

    expect(response.status).toBe(401)
    expect(backend.requests).toEqual([])
  })

  it('passes Django\'s refusal through', async () => {
    const body = { detail: 'No gift card purchase with these details can be withdrawn from.', code: 'withdrawal_not_available' }
    backend.reply(jsonResponse(body, 404))

    const response = await send()

    expect(response.status).toBe(404)
    expect(response.body).toEqual(body)
  })

  it.each([
    ['no key', { ...STATEMENT, key: undefined }],
    ['no name', { ...STATEMENT, fullName: '' }],
    ['purchase number 0', { ...STATEMENT, purchaseId: 0 }],
    ['a reason over 1000 characters', { ...STATEMENT, reason: 'α'.repeat(1001) }],
  ])('refuses %s without calling Django', async (_label, body) => {
    const response = await send(body)

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
  })
})
