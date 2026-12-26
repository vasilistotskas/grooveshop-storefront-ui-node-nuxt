import { describe, expect, it } from 'vitest'
import cookieControl from '#cookie-control-options'
import { getAllCookieIdsString } from '~~/runtime/cookies/methods'
import providerSignup from '~~/server/api/_allauth/app/v1/auth/provider/signup.post'
import handler from '~~/server/api/_allauth/app/v1/auth/signup.post'
import webauthnSignup from '~~/server/api/_allauth/app/v1/auth/webauthn/signup.post'
import { backend, callRoute, jsonResponse } from '~~/test/helpers/nitro'
import { makePendingFlowResponse } from '~~/test/fixtures/allauth'

/**
 * The forms that begin a sign-up. Email verification is mandatory, so each
 * answers 401 with the pending `verify_email` flow, returned to the browser as
 * it is, and makes no account: that is the code's, which tells Django what the
 * visitor allows by then (`email/verify.post.spec.ts`).
 */
const email = 'new@example.com'
const password = 'correct-horse-battery'

describe.each([
  ['auth/signup', handler, { email, password }],
  ['auth/provider/signup', providerSignup, { email }],
  ['auth/webauthn/signup', webauthnSignup, { email }],
] as const)('POST /api/_allauth/app/v1/%s', (path, route, body) => {
  const post = (extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) =>
    callRoute(route, { route: `/api/_allauth/app/v1/${path}`, method: 'POST', body: { ...body, ...extra }, headers })

  it('says nothing of advertising, which the visitor allows', async () => {
    backend.reply(jsonResponse(makePendingFlowResponse('verify_email'), 401))

    const response = await post({}, {
      'cookie': `ncc_c=${getAllCookieIdsString(cookieControl)}; ncc_e=n~ad_storage; _fbp=fb.1.1700000000.123; _fbc=fb.1.1700000001.abc`,
      'x-meta-event-id': '0b8e4c6a5f0d4a399d583f2b1c7a9e10',
    })

    expect(response.status).toBe(401)
    const sent = backend.lastRequest
    expect(sent.path).toBe(`http://backend.test/_allauth/app/v1/${path}`)
    expect([...sent.headers.keys()].filter(name => /^x-(?:consent|meta)-/.test(name))).toEqual([])
  })

  it('hands Django the refusal of marketing email inside the sign-up', async () => {
    backend.reply(jsonResponse(makePendingFlowResponse('verify_email'), 401))

    await post({ marketing_opt_out: true })

    expect(backend.lastRequest.body).toEqual({ ...body, marketing_opt_out: true })
  })
})
