import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/loyalty/streak/badge.put'
import { backend, callRoute, jsonResponse, testSession, serveStore } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { makeReadingStreak } from '~~/test/fixtures/loyalty'

/**
 * PUT /api/loyalty/streak/badge: the signed-in shopper's choice to show their
 * reading badge beside their comments.
 */

const route = '/api/loyalty/streak/badge'
const call = (body: unknown = { showBadge: true }) => callRoute(handler, { route, url: route, method: 'PUT', body })
const signIn = () => testSession.set({ user: { id: 5 }, secure: { accessToken: 'knox-1' } })

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('PUT /api/loyalty/streak/badge', () => {
  it('sends the choice to Django as the shopper and answers the streak', async () => {
    signIn()
    const streak = makeReadingStreak({ showBadge: true })
    backend.reply(streak)

    const response = await call()

    expect(response.status).toBe(200)
    expect(response.body).toEqual(streak)
    expect(backend.requests).toHaveLength(1)
    expect(backend.lastRequest.method).toBe('PUT')
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/loyalty/streak/badge')
    expect(backend.lastRequest.body).toEqual({ showBadge: true })
    expect(backend.lastRequest.headers.get('authorization')).toBe('Bearer knox-1')
  })

  it.each([
    ['no choice', {}],
    ['a choice that is no yes or no', { showBadge: 'yes' }],
  ])('refuses %s without asking Django', async (_case, body) => {
    signIn()

    const response = await call(body)

    expect(response.status).toBe(400)
    expect(backend.requests).toEqual([])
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

  it('passes Django\'s refusal on with its sentence', async () => {
    signIn()
    const refusal = { detail: 'Verify your email address to show the reading badge.', code: 'unverified_email' }
    backend.reply(jsonResponse(refusal, 403))

    const response = await call()

    expect(response.status).toBe(403)
    expect(response.body).toEqual(refusal)
  })
})
