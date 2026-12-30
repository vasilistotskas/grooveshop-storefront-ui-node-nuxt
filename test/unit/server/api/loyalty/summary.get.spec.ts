import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/loyalty/summary.get'
import { backend, callRoute, testSession, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

/**
 * GET /api/loyalty/summary: the signed-in shopper's own balance and tier.
 * Per user, so it needs a session and asks Django with its token; a visitor
 * without one is answered 401 here (Django would refuse them too), and
 * Django is not asked.
 */

const route = '/api/loyalty/summary'
const summary = { pointsBalance: 120, totalXp: 900, level: 3, tier: null, pointsToNextTier: 80, streak: null }

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('GET /api/loyalty/summary', () => {
  it('asks Django for the summary as the shopper', async () => {
    testSession.set({ user: { id: 5 }, secure: { accessToken: 'knox-1' } })
    backend.reply(summary)

    const response = await callRoute(handler, { route, url: route })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(summary)
    expect(backend.requests).toHaveLength(1)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/loyalty/summary')
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('shop.test')
  })

  it('answers 401 to a visitor who is not signed in, without asking Django', async () => {
    const response = await callRoute(handler, { route, url: route })

    expect(response.status).toBe(401)
    expect(backend.requests).toEqual([])
  })
})
