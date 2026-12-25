import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/auth/oauth-params.get'
import { endUserSession } from '~~/server/utils/userSession'
import { callRoute, createRequestEvent, testSession } from '~~/test/helpers/nitro'

/**
 * GET /api/auth/oauth-params: hands the OAuth callback's params (stored
 * in the encrypted session by the provider route, never put in a URL) to
 * the page exactly once.
 */

const route = '/api/auth/oauth-params'
const oauthParams = { provider: 'google', process: 'login', sessionToken: 'sess-oauth' }

describe('GET /api/auth/oauth-params', () => {
  it('returns the stored params and removes them, keeping the rest of the session', async () => {
    testSession.set({ user: { id: 5 }, secure: { accessToken: 'knox-1', oauthParams } })

    const response = await callRoute(handler, { route })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(oauthParams)
    expect(testSession.data.secure).toEqual({ accessToken: 'knox-1', generation: expect.any(String) })
    expect(testSession.data.user).toEqual({ id: 5 })
  })

  it('answers 404 to a visitor without a session, creating none', async () => {
    const response = await callRoute(handler, { route })

    expect(response.status).toBe(404)
    expect(testSession.minted).toBe(0)
  })

  it('answers 404 the second time', async () => {
    testSession.set({ secure: { oauthParams } })

    await callRoute(handler, { route })
    const again = await callRoute(handler, { route })

    expect(again.status).toBe(404)
  })

  it('answers 404 when they cannot be removed: the shopper has signed out since', async () => {
    const beganAt = Date.now()
    const before = { secure: { oauthParams, generation: 'before' } }
    testSession.set(before)
    await endUserSession(createRequestEvent({ method: 'DELETE' }), 'moved')
    testSession.set(before)

    const response = await callRoute(handler, { route, context: { beganAt } })

    expect(response.status).toBe(404)
    expect(response.headers.getSetCookie()).toEqual([])
  })
})
