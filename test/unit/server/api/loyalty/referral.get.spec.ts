import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/loyalty/referral.get'
import { backend, callRoute, jsonResponse, testSession, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

const route = '/api/loyalty/referral'
const summary = {
  code: 'AB12CD34EF',
  shareUrl: 'https://shop.test/account/signup?ref=AB12CD34EF',
  rewardedFriends: 2,
  pointsEarned: 200,
}

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('GET /api/loyalty/referral', () => {
  it('answers the signed-in shopper\'s code, link and earnings', async () => {
    testSession.set({ user: { id: 7 }, secure: { accessToken: 'knox-1' } })
    backend.reply(summary)

    const response = await callRoute(handler, { route })

    expect(response.body).toEqual(summary)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/loyalty/referral')
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
  })

  it('passes on that referrals are off', async () => {
    testSession.set({ user: { id: 7 }, secure: { accessToken: 'knox-1' } })
    backend.reply(jsonResponse({ detail: 'off', code: 'referral_off' }, 404))

    const response = await callRoute(handler, { route })

    expect(response.status).toBe(404)
    expect(response.body).toEqual({ detail: 'off', code: 'referral_off' })
  })

  it('asks Django nothing for a visitor who is not signed in', async () => {
    const response = await callRoute(handler, { route })

    expect(response.status).toBe(401)
    expect(backend.requests).toEqual([])
  })
})
