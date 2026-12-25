import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/giftcard/withdrawal/lookup.post'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { makeGiftCardWithdrawalOffer } from '~~/test/fixtures/withdrawal'
import { backend, callRoute, jsonResponse, serveStore, testSession } from '~~/test/helpers/nitro'

/** POST /api/giftcard/withdrawal/lookup: what a gift card purchase is still open to. */

const lookup = (body: Record<string, unknown>) =>
  callRoute(handler, { route: '/api/giftcard/withdrawal/lookup', url: '/api/giftcard/withdrawal/lookup', method: 'POST', body })

beforeEach(() => {
  serveStore(storeWithFeatures(['giftCards']))
})

describe('POST /api/giftcard/withdrawal/lookup', () => {
  // A purchase made signed in never opens by email.
  it('asks for a guest\'s purchase by its email and with no token, on a store that sells no cards any more', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    const offer = makeGiftCardWithdrawalOffer()
    backend.reply(offer)

    const response = await lookup({ purchaseId: 12, email: 'maria@example.com' })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(offer)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/giftcard/withdrawal/lookup')
    expect(backend.lastRequest.body).toEqual({ purchaseId: 12, email: 'maria@example.com' })
    expect(backend.lastRequest.headers.get('authorization')).toBeNull()
  })

  it('asks for the signed-in buyer\'s purchase with their token', async () => {
    testSession.set({ user: { id: 9 }, secure: { accessToken: 'knox-1' } })
    backend.reply(makeGiftCardWithdrawalOffer())

    await lookup({ purchaseId: 12 })

    expect(backend.lastRequest.body).toEqual({ purchaseId: 12 })
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
  })

  it('answers 401 to a signed-out shopper who gives no email, without calling Django', async () => {
    const response = await lookup({ purchaseId: 12 })

    expect(response.status).toBe(401)
    expect(backend.requests).toEqual([])
  })

  it.each([
    [404, { detail: 'No gift card purchase with these details can be withdrawn from.', code: 'withdrawal_not_available' }],
    [429, { detail: 'Request was throttled.', code: 'throttled' }],
  ])('passes Django\'s %i body through', async (status, body) => {
    backend.reply(jsonResponse(body, status))

    const response = await lookup({ purchaseId: 12, email: 'maria@example.com' })

    expect(response.status).toBe(status)
    expect(response.body).toEqual(body)
  })

  it('refuses an answer that names no deadline', async () => {
    backend.reply({ ...makeGiftCardWithdrawalOffer(), deadline: null })

    expect((await lookup({ purchaseId: 12, email: 'maria@example.com' })).status).toBe(422)
  })
})
