import { describe, expect, it } from 'vitest'
import codeConfirm from '~~/server/api/_allauth/app/v1/auth/code/confirm.post'
import emailVerify from '~~/server/api/_allauth/app/v1/auth/email/verify.post'
import passwordReset from '~~/server/api/_allauth/app/v1/auth/password/reset.post'
import providerSignup from '~~/server/api/_allauth/app/v1/auth/provider/signup.post'
import providerToken from '~~/server/api/_allauth/app/v1/auth/provider/token.post'
import signup from '~~/server/api/_allauth/app/v1/auth/signup.post'
import webauthnSignup from '~~/server/api/_allauth/app/v1/auth/webauthn/signup.post'
import { backend, callRoute, jsonResponse } from '~~/test/helpers/nitro'
import { makePendingFlowResponse } from '~~/test/fixtures/allauth'

/**
 * Django reads a friend's invitation from `X-Referral-Code` on every request
 * that can create an account or prove its address (`docs/loyalty-referrals.md`
 * there); each of those proxies sends the one the browser keeps.
 */
const email = 'new@example.com'
const password = 'correct-horse-battery'
const ROUTES = [
  ['auth/signup', signup, { email, password }],
  ['auth/webauthn/signup', webauthnSignup, { email }],
  ['auth/provider/token', providerToken, { provider: 'google', process: 'login', token: { client_id: 'c', id_token: 't' } }],
  ['auth/provider/signup', providerSignup, { email }],
  ['auth/email/verify', emailVerify, { key: 'k' }],
  ['auth/code/confirm', codeConfirm, { code: '123456' }],
  ['auth/password/reset', passwordReset, { key: 'k', password }],
] as const

describe.each(ROUTES)('POST %s', (path, handler, body) => {
  const post = async (cookie?: string) => {
    backend.reply(jsonResponse(makePendingFlowResponse('verify_email'), 401))
    await callRoute(handler, {
      route: `/api/_allauth/app/v1/${path}`,
      method: 'POST',
      body,
      headers: cookie ? { cookie } : {},
    })
    expect(backend.lastRequest.path).toBe(`http://backend.test/_allauth/app/v1/${path}`)
    return backend.lastRequest.headers
  }

  it('sends the invitation the browser keeps', async () => {
    expect((await post('referral-code=AB12CD34EF')).get('x-referral-code')).toBe('AB12CD34EF')
  })

  it('sends none without one', async () => {
    expect((await post()).has('x-referral-code')).toBe(false)
  })
})
