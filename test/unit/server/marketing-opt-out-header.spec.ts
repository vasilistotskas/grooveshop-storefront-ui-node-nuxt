import { describe, expect, it } from 'vitest'
import providerSignup from '~~/server/api/_allauth/app/v1/auth/provider/signup.post'
import providerToken from '~~/server/api/_allauth/app/v1/auth/provider/token.post'
import signup from '~~/server/api/_allauth/app/v1/auth/signup.post'
import webauthnSignup from '~~/server/api/_allauth/app/v1/auth/webauthn/signup.post'
import { backend, callRoute, jsonResponse } from '~~/test/helpers/nitro'
import { makePendingFlowResponse } from '~~/test/fixtures/allauth'

/**
 * Django reads a refusal of marketing email from `X-Marketing-Opt-Out` on the
 * requests that can create an account. A provider's token has no form to say
 * it in, so there the header is the only word of it.
 */
const email = 'new@example.com'
const ROUTES = [
  ['auth/signup', signup, { email, password: 'correct-horse-battery' }],
  ['auth/webauthn/signup', webauthnSignup, { email }],
  ['auth/provider/token', providerToken, { provider: 'google', process: 'login', token: { client_id: 'c', id_token: 't' } }],
  ['auth/provider/signup', providerSignup, { email }],
] as const

describe.each(ROUTES)('POST %s', (path, handler, body) => {
  const post = async (cookie?: string, answer: Record<string, unknown> = {}) => {
    backend.reply(jsonResponse(makePendingFlowResponse('verify_email'), 401))
    await callRoute(handler, {
      route: `/api/_allauth/app/v1/${path}`,
      method: 'POST',
      body: { ...body, ...answer },
      headers: cookie ? { cookie } : {},
    })
    expect(backend.lastRequest.path).toBe(`http://backend.test/_allauth/app/v1/${path}`)
    return backend.lastRequest.headers
  }

  it('sends the refusal the browser keeps', async () => {
    expect((await post('marketing-opt-out=refused')).get('x-marketing-opt-out')).toBe('1')
  })

  it('sends none without one', async () => {
    expect((await post()).has('x-marketing-opt-out')).toBe(false)
  })

  it.runIf(path !== 'auth/provider/token')('follows the form\'s own answer when the kept refusal was taken back', async () => {
    expect((await post('marketing-opt-out=refused', { marketing_opt_out: false })).has('x-marketing-opt-out')).toBe(false)
  })
})
