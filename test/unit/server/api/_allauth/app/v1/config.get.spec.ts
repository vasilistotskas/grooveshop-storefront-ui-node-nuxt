import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/_allauth/app/v1/config.get'
import { backend, callRoute, jsonResponse, testSession } from '~~/test/helpers/nitro'
import { makeAllAuthConfig } from '~~/test/fixtures/allauth'

/**
 * GET /api/_allauth/app/v1/config: allauth's public configuration, which
 * every page needs to render its sign-in options. An expired session
 * (410) must not take it down: the stale session is dropped and the
 * config fetched again anonymously.
 */

const route = '/api/_allauth/app/v1/config'
const CONFIG_URL = 'http://backend.test/_allauth/app/v1/config'

const configResponse = makeAllAuthConfig()

const expired = jsonResponse({ status: 410, data: { flows: [] }, meta: { is_authenticated: false } }, 410)

describe('GET /api/_allauth/app/v1/config', () => {
  it('fetches the config with the visitor\'s session', async () => {
    testSession.set({ secure: { sessionToken: 'sess-1' } })
    backend.reply(configResponse)

    const response = await callRoute(handler, { route })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(configResponse)
    expect(backend.lastRequest.path).toBe(CONFIG_URL)
    expect(backend.lastRequest.headers.get('x-session-token')).toBe('sess-1')
  })

  it('fetches the config for a visitor without a session and creates none', async () => {
    backend.reply(configResponse)

    const response = await callRoute(handler, { route })

    expect(response.status).toBe(200)
    expect(backend.lastRequest.headers.has('x-session-token')).toBe(false)
    expect(testSession.minted).toBe(0)
    expect(response.headers.getSetCookie()).toEqual([])
  })

  it('drops an expired session and retries anonymously', async () => {
    testSession.set({ secure: { sessionToken: 'sess-expired' }, user: { id: 5 } })
    backend.replyOnce(expired)
    backend.replyOnce(configResponse)

    const response = await callRoute(handler, { route })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(configResponse)
    expect(testSession.data).toEqual({})
    const [first, retry] = backend.requests
    expect(first!.headers.get('x-session-token')).toBe('sess-expired')
    expect(retry!.path).toBe(CONFIG_URL)
    expect(retry!.headers.has('x-session-token')).toBe(false)
  })

  it('answers a failed retry as any failure, without tokens', async () => {
    testSession.set({ secure: { sessionToken: 'sess-expired' }, user: { id: 5 } })
    backend.replyOnce(expired)
    backend.replyOnce(jsonResponse({ status: 403, meta: { session_token: 'leaked-session' } }, 403))

    const response = await callRoute(handler, { route })

    expect(response.status).toBe(403)
    expect(JSON.stringify(response.body)).not.toContain('leaked-session')
  })

  it('fails with the upstream status for any other error', async () => {
    backend.reply(jsonResponse({ status: 403, errors: [] }, 403))

    const response = await callRoute(handler, { route })

    expect(response.status).toBe(403)
    expect(backend.requests).toHaveLength(1)
  })
})
