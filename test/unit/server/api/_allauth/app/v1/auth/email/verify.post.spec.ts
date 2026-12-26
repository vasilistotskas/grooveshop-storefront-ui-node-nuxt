import { describe, expect, it } from 'vitest'
import cookieControl from '#cookie-control-options'
import { getAllCookieIdsString } from '~~/runtime/cookies/methods'
import handler from '~~/server/api/_allauth/app/v1/auth/email/verify.post'
import providerToken from '~~/server/api/_allauth/app/v1/auth/provider/token.post'
import type { BackendRequest } from '~~/test/helpers/nitro'
import { backend, callRoute, jsonResponse, testSession } from '~~/test/helpers/nitro'
import { makeSessionResponse } from '~~/test/fixtures/allauth'
import { makeUserDetails } from '~~/test/fixtures/user'

const route = '/api/_allauth/app/v1/auth/email/verify'

/**
 * A signed-in shopper who changes their email: Django revokes their API tokens
 * as it confirms the address and answers with a new one, which the account is
 * then read with.
 */

/** Django after the change: the old token is revoked, the answer's one works. */
function djangoChangesTheEmail() {
  const confirmed = makeSessionResponse({ user: { id: 5, email: 'new@example.com' } })
  backend.reply((request: BackendRequest) => {
    if (request.path.endsWith('/auth/email/verify')) {
      return { ...confirmed, meta: { ...confirmed.meta, access_token: 'knox-new' } }
    }
    return request.headers.get('authorization') === 'Bearer knox-new'
      ? makeUserDetails({ id: 5, email: 'new@example.com' })
      : jsonResponse({ detail: 'Invalid token.' }, 401)
  })
}

describe('POST /api/_allauth/app/v1/auth/email/verify', () => {
  it('goes on with the new access token, and keeps the shopper signed in', async () => {
    testSession.set({ user: { id: 5, email: 'old@example.com' }, secure: { sessionToken: 'sess-1', accessToken: 'knox-revoked' } })
    djangoChangesTheEmail()

    const response = await callRoute(handler, { route, method: 'POST', body: { key: '482913' } })

    expect(response.status).toBe(200)
    expect(testSession.data.secure).toEqual({ sessionToken: 'sess-1', accessToken: 'knox-new', generation: expect.any(String) })
    expect(testSession.data.user).toMatchObject({ id: 5, email: 'new@example.com' })
  })
})

/**
 * The two requests that make an account say what the visitor allows as they are
 * sent (`adConsentHeaders`), and Django reports the sign-up to Meta by it.
 */
describe.each([
  ['auth/email/verify', handler, { key: '482913' }],
  ['auth/provider/token', providerToken, { provider: 'google', process: 'login', token: { client_id: 'c', id_token: 't' } }],
] as const)('POST /api/_allauth/app/v1/%s, which makes an account', (path, makesAccount, body) => {
  const SIGNED_UP = makeSessionResponse({ user: { id: 5 } })
  const post = async (allowed: string) => {
    backend.reply(({ path: asked }: BackendRequest) => asked.endsWith(path)
      ? { ...SIGNED_UP, meta: { ...SIGNED_UP.meta, session_token: 's', access_token: 'k', signed_up: true, signed_up_event_id: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6' } }
      : makeUserDetails({ id: 5 }))
    const response = await callRoute(makesAccount, {
      route: `/api/_allauth/app/v1/${path}`,
      method: 'POST',
      body,
      headers: { cookie: `ncc_c=${getAllCookieIdsString(cookieControl)}; ncc_e=n~${allowed}; _fbp=fb.1.1700000000.123; _fbc=fb.1.1700000001.abc` },
    })
    const sent = backend.requests.find(request => request.path.endsWith(path))!
    return { response, sent: Object.fromEntries([...sent.headers].filter(([name]) => /^x-(?:consent|meta)-/.test(name))) }
  }

  it('sends the consent and the pixel cookies with ad_storage', async () => {
    const { sent } = await post('ad_storage')

    expect(sent).toEqual({ 'x-consent-ads': 'granted', 'x-meta-fbp': 'fb.1.1700000000.123', 'x-meta-fbc': 'fb.1.1700000001.abc' })
  })

  it('sends none of them without it', async () => {
    const { sent } = await post('analytics_storage')

    expect(sent).toEqual({})
  })

  it('answers the browser with the id of the event, and no token', async () => {
    const { response } = await post('ad_storage')

    expect(response.body).toEqual({
      ...SIGNED_UP,
      meta: { is_authenticated: true, signed_up: true, signed_up_event_id: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6' },
    })
  })
})
