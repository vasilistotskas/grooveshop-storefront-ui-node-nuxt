import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { failWith } from '~~/test/helpers/api'
import { asProxiedError, makeBadResponse, makePendingFlowResponse } from '~~/test/fixtures/allauth'
import { fakePush, removeFakePush } from '~~/test/helpers/webPush'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
const { hooks, ga4, metaPixel, tiktokPixel, route } = vi.hoisted(() => ({
  route: { query: {} as Record<string, string> },
  hooks: {
    onResponse: vi.fn((..._args: unknown[]) => Promise.resolve()),
    onResponseError: vi.fn((..._args: unknown[]) => Promise.resolve()),
  },
  ga4: { trackLogin: vi.fn(), trackSignUp: vi.fn() },
  metaPixel: { trackCompleteRegistration: vi.fn(), newEventId: () => 'b7c1f0a2d94e4f6b8a1c3e5d7f9a0b12' },
  tiktokPixel: { trackCompleteRegistration: vi.fn() },
}))

mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('onAllAuthResponse', () => hooks.onResponse)
mockNuxtImport('onAllAuthResponseError', () => hooks.onResponseError)
mockNuxtImport('useGA4', () => () => ga4)
mockNuxtImport('useMetaPixel', () => () => metaPixel)
mockNuxtImport('useTikTokPixel', () => () => tiktokPixel)
mockNuxtImport('useRoute', () => () => route)

const AUTH = '/api/_allauth/app/v1/auth'
const FORGET_DEVICE = '/api/notification/push/unsubscribe'
const OK = { ok: true, status: 200, _data: { status: 200, meta: { is_authenticated: true } } }
const VERIFY_EMAIL_PENDING = { ok: false, status: 401, _data: asProxiedError(makePendingFlowResponse('verify_email')).data }
const MFA_PENDING = { ok: false, status: 401, _data: asProxiedError(makePendingFlowResponse('mfa_authenticate')).data }

/**
 * ofetch runs `onResponse` for every response and `onResponseError`
 * after it for a non-2xx one. The mock plays that part with the given
 * responses, so a spec sees what each wrapper does in its hooks.
 */
function respondWith(...responses: Array<{ ok: boolean, status: number, _data: unknown }>) {
  api.mockImplementation(async (_url, options) => {
    for (const response of responses) {
      await options?.onResponse?.({ response })
      if (!response.ok) await options?.onResponseError?.({ response })
    }
    return responses.at(-1)?._data
  })
}

const credential = { type: 'public-key', id: 'credential-id', rawId: 'raw-id', response: {} }

type Authentication = ReturnType<typeof useAllAuthAuthentication>

describe('useAllAuthAuthentication', () => {
  beforeEach(() => {
    respondWith(OK, MFA_PENDING)
  })

  /**
   * Every wrapper is one request to one allauth endpoint whose answers go
   * through the auth pipeline (`onAllAuthResponse` for the response,
   * `onAllAuthResponseError` for a failure) — the `auth:change` hook is
   * how a login, logout or pending flow reaches the rest of the app.
   */
  it.each<[string, string, string, (a: Authentication) => Promise<unknown>, unknown]>([
    ['getSession', 'GET', '/session', a => a.getSession(), undefined],
    ['deleteSession', 'DELETE', '/session', a => a.deleteSession(), undefined],
    ['login', 'POST', '/login', a => a.login({ email: 'shopper@example.com', password: 'secret' }), { email: 'shopper@example.com', password: 'secret' }],
    ['signup', 'POST', '/signup', a => a.signup({ email: 'new@example.com', password: 'secret' }), { email: 'new@example.com', password: 'secret' }],
    ['emailVerify', 'POST', '/email/verify', a => a.emailVerify({ key: 'verify-key' }), { key: 'verify-key' }],
    ['reauthenticate', 'POST', '/reauthenticate', a => a.reauthenticate({ password: 'secret' }), { password: 'secret' }],
    ['passwordRequest', 'POST', '/password/request', a => a.passwordRequest({ email: 'shopper@example.com' }), { email: 'shopper@example.com' }],
    ['getPasswordReset', 'GET', '/password/reset', a => a.getPasswordReset('reset-key'), undefined],
    ['passwordReset', 'POST', '/password/reset', a => a.passwordReset({ key: 'reset-key', password: 'new-secret' }), { key: 'reset-key', password: 'new-secret' }],
    ['providerToken', 'POST', '/provider/token', a => a.providerToken({ provider: 'google', process: 'login', token: { client_id: 'client', access_token: 'token' } }), { provider: 'google', process: 'login', token: { client_id: 'client', access_token: 'token' } }],
    ['providerSignup', 'POST', '/provider/signup', a => a.providerSignup({ email: 'shopper@example.com' }), { email: 'shopper@example.com' }],
    ['twoFaAuthenticate', 'POST', '/2fa/authenticate', a => a.twoFaAuthenticate({ code: '123456' }), { code: '123456' }],
    ['twoFaReauthenticate', 'POST', '/2fa/reauthenticate', a => a.twoFaReauthenticate({ code: '123456' }), { code: '123456' }],
    ['requestLoginCode', 'POST', '/code/request', a => a.requestLoginCode({ email: 'shopper@example.com' }), { email: 'shopper@example.com' }],
    ['confirmLoginCode', 'POST', '/code/confirm', a => a.confirmLoginCode({ code: '123456' }), { code: '123456' }],
    ['getWebAuthnRequestOptionsForReauthentication', 'GET', '/webauthn/reauthenticate', a => a.getWebAuthnRequestOptionsForReauthentication(), undefined],
    ['reauthenticateUsingWebAuthn', 'POST', '/webauthn/reauthenticate', a => a.reauthenticateUsingWebAuthn({ credential }), { credential }],
    ['getWebAuthnRequestOptionsForAuthentication', 'GET', '/webauthn/authenticate', a => a.getWebAuthnRequestOptionsForAuthentication(), undefined],
    ['authenticateUsingWebAuthn', 'POST', '/webauthn/authenticate', a => a.authenticateUsingWebAuthn({ credential }), { credential }],
    ['getWebAuthnRequestOptionsForLogin', 'GET', '/webauthn/login', a => a.getWebAuthnRequestOptionsForLogin(), undefined],
    ['loginUsingWebAuthn', 'POST', '/webauthn/login', a => a.loginUsingWebAuthn({ credential }), { credential }],
    ['getWebAuthnCreateOptionsAtSignup', 'GET', '/webauthn/signup', a => a.getWebAuthnCreateOptionsAtSignup(), undefined],
    ['signUpByPasskey', 'POST', '/webauthn/signup', a => a.signUpByPasskey({ email: 'shopper@example.com' }), { email: 'shopper@example.com' }],
    ['signupWebAuthnCredential', 'PUT', '/webauthn/signup', a => a.signupWebAuthnCredential({ name: 'Passkey', credential }), { name: 'Passkey', credential }],
  ])('%s sends %s %s and routes allauth\'s answers through the auth pipeline', async (_name, method, path, call, body) => {
    const result = await call(useAllAuthAuthentication())

    const [request] = api.callsTo(`${AUTH}${path}`)
    expect(api).toHaveBeenCalledTimes(1)
    expect(request?.options.method).toBe(method)
    expect(request?.options.body).toEqual(body)
    expect(result).toEqual(MFA_PENDING._data)
    expect(hooks.onResponse.mock.calls.map(([response]) => response)).toEqual([OK, MFA_PENDING])
    expect(hooks.onResponseError.mock.calls.map(([response]) => response)).toEqual([MFA_PENDING])
  })

  describe.each([
    ['resendLoginCode', '/code/resend', (a: Authentication) => a.resendLoginCode()],
    ['resendEmailVerificationCode', '/email/verify/resend', (a: Authentication) => a.resendEmailVerificationCode()],
  ])('%s', (_name, path, call) => {
    it('posts without a body and keeps its acknowledgement out of auth-change detection', async () => {
      // allauth never sets is_authenticated on a bare StatusOK, but were one
      // to, a 200 without a user would be read as a logout mid-verification.
      const ack = { ok: true, status: 200, _data: { status: 200, meta: { is_authenticated: false } } }
      respondWith(ack)

      const result = await call(useAllAuthAuthentication())

      const [request] = api.callsTo(`${AUTH}${path}`)
      expect(request?.options.method).toBe('POST')
      expect(request?.options.body).toBeUndefined()
      expect(result).toEqual(ack._data)
      expect(hooks.onResponse).not.toHaveBeenCalled()
      expect(hooks.onResponseError).not.toHaveBeenCalled()
    })

    it('still routes an expired session through the auth pipeline', async () => {
      const gone = { ok: false, status: 410, _data: { data: { status: 410 } } }
      respondWith(gone)

      await call(useAllAuthAuthentication())

      expect(hooks.onResponseError.mock.calls.map(([response]) => response)).toEqual([gone])
    })
  })

  describe('request headers', () => {
    it.each<[string, (a: Authentication) => Promise<unknown>, string, Record<string, string>]>([
      ['getPasswordReset', a => a.getPasswordReset('reset-key'), '/password/reset', { 'X-Password-Reset-Key': 'reset-key' }],
    ])('%s carries the key allauth reads from a header', async (_name, call, path, headers) => {
      await call(useAllAuthAuthentication())

      expect(api.callsTo(`${AUTH}${path}`)[0]?.options.headers).toEqual(expect.objectContaining(headers))
    })
  })

  describe('deleteSession', () => {
    /** `explicit` is what lets the auth plugin keep a user-initiated logout silent. */
    it.each([
      [{ explicit: true }, { explicit: true }],
      [undefined, { explicit: false }],
    ])('passes %o to both auth hooks as %o', async (args, meta) => {
      await useAllAuthAuthentication().deleteSession(args)

      expect(hooks.onResponse).toHaveBeenCalledWith(OK, meta)
      expect(hooks.onResponseError).toHaveBeenCalledWith(MFA_PENDING, meta)
    })

    describe('on a browser that has the account\'s notices on', () => {
      afterEach(() => {
        vi.useRealTimers()
        removeFakePush()
      })

      it('has Django forget this device while the session still counts', async () => {
        const push = fakePush()
        const held = push.seed()

        await useAllAuthAuthentication().deleteSession({ explicit: true })

        expect(api.mock.calls.map(([url]) => url)).toEqual([FORGET_DEVICE, `${AUTH}/session`])
        expect(api.callsTo(FORGET_DEVICE)[0]?.options.body).toEqual({ endpoint: held.endpoint })
        expect(push.subscription).toBeNull()
      })

      it('signs out without waiting for a push service that does not answer', async () => {
        vi.useFakeTimers()
        const push = fakePush()
        push.seed().unsubscribe.mockImplementation(() => new Promise(() => {}))
        api.mockImplementation(async () => OK._data)

        const signedOut = useAllAuthAuthentication().deleteSession()
        await vi.advanceTimersByTimeAsync(0)

        expect(api.callsTo(`${AUTH}/session`).map(c => c.options.method)).toEqual(['DELETE'])
        await expect(signedOut).resolves.toEqual(OK._data)
      })

      it.each([
        ['fails', failWith(502)],
        ['does not answer', () => new Promise(() => {})],
      ])('signs out all the same when Django %s', async (_case, django) => {
        vi.useFakeTimers()
        const push = fakePush()
        push.seed()
        api.mockImplementation(async url => url === FORGET_DEVICE ? django() : OK._data)

        const signedOut = useAllAuthAuthentication().deleteSession()
        await vi.advanceTimersByTimeAsync(PUSH_FORGET_TIMEOUT_MS)

        await expect(signedOut).resolves.toEqual(OK._data)
        expect(api.callsTo(`${AUTH}/session`).map(c => c.options.method)).toEqual(['DELETE'])
        expect(push.subscription).toBeNull()
      })
    })
  })

  describe('login', () => {
    it('leaves login tracking to the auth plugin', async () => {
      respondWith(OK)

      await useAllAuthAuthentication().login({ email: 'shopper@example.com', password: 'secret' })

      expect(ga4.trackLogin).not.toHaveBeenCalled()
    })

    it('does not report a login that still needs the second factor', async () => {
      respondWith(MFA_PENDING)

      await useAllAuthAuthentication().login({ email: 'shopper@example.com', password: 'secret' })

      expect(ga4.trackLogin).not.toHaveBeenCalled()
      expect(hooks.onResponseError).toHaveBeenCalledWith(MFA_PENDING, {})
    })
  })

  /**
   * allauth answers 409 when the browser is still signed in. The form used
   * to swallow it, so the button did nothing. The credentials just typed
   * decide who signs in: the old session is ended and the request sent
   * once more, never continued, so on a shared computer nobody lands in
   * the previous user's account.
   */
  describe.each<[string, (a: Authentication) => Promise<unknown>]>([
    ['login', a => a.login({ email: 'shopper@example.com', password: 'secret' })],
    ['signup', a => a.signup({ email: 'shopper@example.com', password: 'secret' })],
  ])('%s while the browser is still signed in', (endpoint, call) => {
    const conflict = failWith(409, asProxiedError({ status: 409 }).data)
    const wrongPassword = failWith(400, asProxiedError(makeBadResponse({ message: 'Wrong', code: 'email_password_mismatch', param: 'password' })).data)
    const signedOut = failWith(401, asProxiedError({ status: 401 }).data)

    afterEach(() => {
      removeFakePush()
    })

    it('ends the old session and signs in with what was typed', async () => {
      let attempts = 0
      api.mockImplementation(async (url, options) => {
        if (url === `${AUTH}/${endpoint}` && attempts++ === 0) conflict()
        if (url === `${AUTH}/session`) signedOut()
        await options?.onResponse?.({ response: OK })
        return OK._data
      })

      await expect(call(useAllAuthAuthentication())).resolves.toEqual(OK._data)
      expect(api.callsTo(`${AUTH}/session`).map(c => c.options.method)).toEqual(['DELETE'])
      expect(api.callsTo(`${AUTH}/${endpoint}`)).toHaveLength(2)
    })

    it('takes the earlier account\'s notices off this browser before ending its session', async () => {
      const push = fakePush()
      push.seed()
      let attempts = 0
      api.mockImplementation(async (url) => {
        if (url === `${AUTH}/${endpoint}` && attempts++ === 0) conflict()
        if (url === `${AUTH}/session`) signedOut()
        return OK._data
      })

      await call(useAllAuthAuthentication())

      expect(api.mock.calls.map(([url]) => url)).toEqual([
        `${AUTH}/${endpoint}`,
        FORGET_DEVICE,
        `${AUTH}/session`,
        `${AUTH}/${endpoint}`,
      ])
      expect(push.subscription).toBeNull()
    })

    it('fails when the typed credentials are wrong, without continuing the old session', async () => {
      let attempts = 0
      api.mockImplementation(async (url) => {
        if (url === `${AUTH}/${endpoint}`) {
          if (attempts++ === 0) conflict()
          wrongPassword()
        }
        signedOut()
      })

      await expect(call(useAllAuthAuthentication())).rejects.toMatchObject({ status: 400 })
      expect(api.callsTo(`${AUTH}/session`).map(c => c.options.method)).toEqual(['DELETE'])
    })

    it('still fails on any other error without touching the session', async () => {
      api.mockImplementation(async () => wrongPassword())

      await expect(call(useAllAuthAuthentication())).rejects.toMatchObject({ status: 400 })
      expect(api.callsTo(`${AUTH}/session`)).toEqual([])
    })
  })

  describe('signup', () => {
    const credentials = { email: 'new@example.com', password: 'secret' }

    it.each([
      ['an immediate 200', OK],
      ['a pending email verification', VERIFY_EMAIL_PENDING],
      ['a pending MFA step', MFA_PENDING],
    ])('leaves all registration tracking to the auth plugin on %s', async (_case, response) => {
      respondWith(response)

      await useAllAuthAuthentication().signup(credentials)

      expect(metaPixel.trackCompleteRegistration).not.toHaveBeenCalled()
      expect(tiktokPixel.trackCompleteRegistration).not.toHaveBeenCalled()
      expect(ga4.trackSignUp).not.toHaveBeenCalled()
    })
  })

  describe('providerRedirect', () => {
    let replace: ReturnType<typeof vi.fn>

    beforeEach(() => {
      replace = vi.fn()
      vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, replace } as Location)
      route.query = {}
    })

    it.each([
      ['login' as const, { redirect: '/checkout' }, '/auth/google?redirect=%2Fcheckout&process=login'],
      ['connect' as const, {}, '/auth/google?process=connect'],
    ])('sends a %s to the provider, keeping the page to return to', (process, query, target) => {
      route.query = query

      useAllAuthAuthentication().providerRedirect({ id: 'google', name: 'Google', flows: ['provider_redirect'] }, process)

      expect(replace).toHaveBeenCalledExactlyOnceWith(target)
    })
  })
})
