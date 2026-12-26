import { describe, expect, it } from 'vitest'
import cookieControl from '#cookie-control-options'
import { getAllCookieIdsString } from '~~/runtime/cookies/methods'
import providerSignup from '~~/server/api/_allauth/app/v1/auth/provider/signup.post'
import providerToken from '~~/server/api/_allauth/app/v1/auth/provider/token.post'
import handler from '~~/server/api/_allauth/app/v1/auth/signup.post'
import webauthnSignup from '~~/server/api/_allauth/app/v1/auth/webauthn/signup.post'
import { backend, callRoute, jsonResponse } from '~~/test/helpers/nitro'
import { makePendingFlowResponse } from '~~/test/fixtures/allauth'

/**
 * POST /api/_allauth/app/v1/auth/signup: the proxy tells Django about the
 * visitor's ad consent (`adConsentHeaders`), so the server's
 * CompleteRegistration is sent only for a visitor who allowed advertising
 * in a decision the banner still counts (`ncc_c` names every category).
 * Email verification is mandatory, so a created account answers 401 with
 * the pending `verify_email` flow, returned to the browser as it is.
 */

const route = '/api/_allauth/app/v1/auth/signup'
const EVENT_ID = '0b8e4c6a-5f0d-4a39-9d58-3f2b1c7a9e10'
const CURRENT_DECISION = `ncc_c=${getAllCookieIdsString(cookieControl)}`
const body = { email: 'new@example.com', password: 'correct-horse-battery' }

const signup = (headers: Record<string, string> = {}, extra: Record<string, unknown> = {}) =>
  callRoute(handler, { route, method: 'POST', body: { ...body, ...extra }, headers })

const ROUTES = [
  ['auth/signup', handler, body],
  ['auth/provider/token', providerToken, { provider: 'google', process: 'login', token: { client_id: 'c', id_token: 't' } }],
  ['auth/provider/signup', providerSignup, { email: body.email }],
  ['auth/webauthn/signup', webauthnSignup, { email: body.email }],
] as const

describe.each(ROUTES)('POST /api/_allauth/app/v1/%s (ad consent)', (path, routeHandler, routeBody) => {
  const post = (headers: Record<string, string> = {}) =>
    callRoute(routeHandler, { route: `/api/_allauth/app/v1/${path}`, method: 'POST', body: routeBody, headers })

  it('sends the consent, the pixel cookies and the browser event id to Django with ad_storage', async () => {
    backend.reply(jsonResponse(makePendingFlowResponse('verify_email'), 401))

    const response = await post({
      'cookie': `${CURRENT_DECISION}; ncc_e=n~ad_storage; _fbp=fb.1.1700000000.123; _fbc=fb.1.1700000001.abc`,
      'x-meta-event-id': EVENT_ID,
    })

    expect(response.status).toBe(401)
    const sent = backend.lastRequest
    expect(sent.path).toBe(`http://backend.test/_allauth/app/v1/${path}`)
    expect(sent.method).toBe('POST')
    expect(sent.headers.get('x-consent-ads')).toBe('granted')
    expect(sent.headers.get('x-meta-fbp')).toBe('fb.1.1700000000.123')
    expect(sent.headers.get('x-meta-fbc')).toBe('fb.1.1700000001.abc')
    expect(sent.headers.get('x-meta-event-id')).toBe(EVENT_ID)
  })

  it('sends Django none of them without ad_storage', async () => {
    backend.reply(jsonResponse(makePendingFlowResponse('verify_email'), 401))

    await post({
      'cookie': `${CURRENT_DECISION}; ncc_e=n~analytics_storage; _fbp=fb.1.1700000000.123`,
      'x-meta-event-id': EVENT_ID,
    })

    const sent = backend.lastRequest
    for (const name of ['x-consent-ads', 'x-meta-fbp', 'x-meta-fbc', 'x-meta-event-id']) {
      expect(sent.headers.has(name)).toBe(false)
    }
  })
})

describe('POST /api/_allauth/app/v1/auth/signup', () => {
  it('hands Django the refusal of marketing email inside the sign-up', async () => {
    backend.reply(jsonResponse(makePendingFlowResponse('verify_email'), 401))

    await signup({}, { marketing_opt_out: true })

    expect(backend.lastRequest.body).toEqual({ ...body, marketing_opt_out: true })
  })
})
