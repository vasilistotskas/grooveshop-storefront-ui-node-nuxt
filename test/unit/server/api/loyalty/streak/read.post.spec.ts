import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/loyalty/streak/read.post'
import { backend, callRoute, jsonResponse, testSession, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { makeReadingStreak } from '~~/test/fixtures/loyalty'

/**
 * POST /api/loyalty/streak/read: the signed-in shopper's read of today, for
 * the store's reading reward. No body; Django's answer is the streak.
 */

const route = '/api/loyalty/streak/read'
const call = () => callRoute(handler, { route, url: route, method: 'POST' })
const signIn = () => testSession.set({ user: { id: 5 }, secure: { accessToken: 'knox-1' } })

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('POST /api/loyalty/streak/read', () => {
  it('tells Django as the shopper and answers the streak', async () => {
    signIn()
    const streak = makeReadingStreak({ days: 4, readToday: true })
    backend.reply(streak)

    const response = await call()

    expect(response.status).toBe(200)
    expect(response.body).toEqual(streak)
    expect(backend.requests).toHaveLength(1)
    expect(backend.lastRequest.method).toBe('POST')
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/loyalty/streak/read')
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('shop.test')
  })

  it('answers 401 to a visitor who is not signed in, without asking Django', async () => {
    const response = await call()

    expect(response.status).toBe(401)
    expect(backend.requests).toEqual([])
  })

  it('answers 404 without asking Django while loyalty is off', async () => {
    signIn()
    serveStore(storeWithFeatures(['loyalty']))

    const response = await call()

    expect(response.status).toBe(404)
    expect(backend.requests).toEqual([])
  })

  it('passes Django\'s refusal of an unverified address on', async () => {
    signIn()
    const refusal = { detail: 'Verify your email address to earn reading rewards.', code: 'unverified_email' }
    backend.reply(jsonResponse(refusal, 403))

    const response = await call()

    expect(response.status).toBe(403)
    expect(response.body).toEqual(refusal)
  })
})
