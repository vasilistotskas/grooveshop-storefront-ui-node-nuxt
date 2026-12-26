import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AuthChangeEvent } from '~~/shared/constants'
import {
  authInfo,
  determineAuthChangeEvent,
  isAllAuthResponseSuccess,
  safeRelativePath,
  returnPath,
  returnTarget,
  getPendingFlows,
  getPendingFlow,
  extractAllAuthError,
  pathForFlow,
  pathForPendingFlow,
  pendingFlowRouteNameFromError,
  reauthenticationPath,
  reauthenticationRequiredFrom,
  pickPreferredAuthenticatorType,
  sortAuthenticatorTypes,
} from '~/utils/auth'
import { FIXTURE_EPOCH, makeBadResponse, makePendingFlowResponse, makeSessionResponse } from '~~/test/fixtures/allauth'

/**
 * The pure half of `app/utils/auth.ts`. The flow constants (`Flows`,
 * `Flow2path`, `AUTHENTICATOR_TYPE_PRIORITY`) resolve to the real
 * `shared/constants` through the unit project's auto-imports; only
 * evlog's `log`, which that project does not provide, is stubbed. The
 * helpers that navigate or call hooks are `test/nuxt/utils/auth.spec.ts`.
 */
const mockLog = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}

describe('Utils - Auth', () => {
  beforeEach(() => {
    vi.stubGlobal('log', mockLog)
  })

  describe('authInfo', () => {
    it('should return default auth info when response is null', () => {
      const result = authInfo(null)

      expect(result).toEqual({
        isAuthenticated: false,
        requiresReauthentication: false,
        user: null,
        pendingFlow: null,
      })
    })

    it('should return default auth info when response is undefined', () => {
      const result = authInfo(undefined)

      expect(result).toEqual({
        isAuthenticated: false,
        requiresReauthentication: false,
        user: null,
        pendingFlow: null,
      })
    })

    it('should identify authenticated user from 200 response', () => {
      const response = makeSessionResponse({ user: { id: 1, email: 'test@example.com', username: 'test' } })

      const result = authInfo(response)

      expect(result.isAuthenticated).toBe(true)
      expect(result.requiresReauthentication).toBe(false)
      expect(result.user).toEqual(response.data.user)
    })

    it('should identify reauthentication required from 401 response', () => {
      const response: AllAuthAuthenticationResponse = {
        status: 401,
        meta: { is_authenticated: true },
        data: { flows: [{ id: 'reauthenticate' }] },
      }

      const result = authInfo(response)

      expect(result.isAuthenticated).toBe(true)
      expect(result.requiresReauthentication).toBe(true)
    })

    it('should identify pending flow', () => {
      const response = makePendingFlowResponse('verify_email')

      const result = authInfo(response)

      expect(result.pendingFlow).toEqual({ id: 'verify_email', is_pending: true })
      expect(result.user).toBeNull()
    })
  })

  describe('isAllAuthResponseSuccess', () => {
    it('should return true for 200 status', () => {
      expect(isAllAuthResponseSuccess(makeSessionResponse())).toBe(true)
    })

    it('should return false for non-200 status', () => {
      expect(isAllAuthResponseSuccess(makePendingFlowResponse('login'))).toBe(false)
    })
  })

  /** A visitor mid-sign-in: allauth's 401 listing `flows`, pending or not. */
  const withFlows = (flows: AllAuthFlow[]): AllAuthAuthenticationResponse => ({
    status: 401,
    meta: { is_authenticated: false },
    data: { flows },
  })

  describe('getPendingFlows', () => {
    it('should return pending flows from response', () => {
      const pendingFlow1: AllAuthFlow = { id: 'login_by_code', is_pending: true }
      const pendingFlow2: AllAuthFlow = { id: 'mfa_authenticate', is_pending: true, types: ['totp'] }
      const completedFlow: AllAuthFlow = { id: 'login' }

      const result = getPendingFlows(withFlows([pendingFlow1, completedFlow, pendingFlow2]))

      expect(result).toEqual([pendingFlow1, pendingFlow2])
    })

    it('should return empty array when no flows exist', () => {
      expect(getPendingFlows(makeSessionResponse())).toEqual([])
    })

    it('should return empty array for error response without data', () => {
      expect(getPendingFlows(makeBadResponse())).toEqual([])
    })
  })

  describe('getPendingFlow', () => {
    it('should return first pending flow', () => {
      const pendingFlow1: AllAuthFlow = { id: 'login_by_code', is_pending: true }
      const pendingFlow2: AllAuthFlow = { id: 'mfa_authenticate', is_pending: true, types: ['totp'] }

      expect(getPendingFlow(withFlows([pendingFlow1, pendingFlow2]))).toEqual(pendingFlow1)
    })

    it('should return null when no pending flows exist', () => {
      expect(getPendingFlow(withFlows([{ id: 'login' }]))).toBeNull()
    })

    it('should return null when no flows exist', () => {
      expect(getPendingFlow(makeSessionResponse())).toBeNull()
    })
  })

  // The thrown $fetch error's real shape: error.data is Nitro's error wrapper
  // (`statusCode`, not `status`), and the allauth payload sits at
  // error.data.data. Build it that way so the tests match production.
  const wrapAllAuthError = (payload: unknown) => ({
    data: { statusCode: 401, statusMessage: 'Unauthorized', data: payload },
  })

  describe('extractAllAuthError', () => {
    it('unwraps the allauth payload from the Nitro error wrapper (error.data.data)', () => {
      const payload = {
        status: 401,
        data: { flows: [{ id: 'login_by_code', is_pending: true }] },
        meta: { is_authenticated: false },
      }

      expect(extractAllAuthError(wrapAllAuthError(payload))).toEqual(payload)
    })

    it('also accepts a payload exposed directly at error.data', () => {
      const payload = {
        status: 401,
        data: { flows: [] },
        meta: { is_authenticated: false },
      }

      expect(extractAllAuthError({ data: payload })).toEqual(payload)
    })

    it('returns null for a non-allauth error shape', () => {
      expect(extractAllAuthError({ data: { message: 'boom' } })).toBeNull()
      expect(extractAllAuthError(new Error('nope'))).toBeNull()
      expect(extractAllAuthError(null)).toBeNull()
    })
  })

  describe('pendingFlowRouteNameFromError', () => {
    it('routes a login_by_code pending flow to the confirm page', () => {
      const error = wrapAllAuthError({
        status: 401,
        data: { flows: [{ id: 'login_by_code', is_pending: true }] },
        meta: { is_authenticated: false },
      })

      expect(pendingFlowRouteNameFromError(error)).toBe('account-login-code-confirm')
    })

    it('routes a pending mfa_authenticate flow to the preferred second factor', () => {
      const error = wrapAllAuthError({
        status: 401,
        data: {
          flows: [{
            id: 'mfa_authenticate',
            is_pending: true,
            types: ['recovery_codes', 'webauthn'],
          }],
        },
        meta: { is_authenticated: false },
      })

      // webauthn outranks recovery_codes in AUTHENTICATOR_TYPE_PRIORITY.
      expect(pendingFlowRouteNameFromError(error)).toBe('account-2fa-authenticate-webauthn')
    })

    it('returns null when the 401 carries no pending flow (a genuine error)', () => {
      const error = wrapAllAuthError({
        status: 401,
        data: { flows: [{ id: 'login' }] },
        meta: { is_authenticated: false },
      })

      expect(pendingFlowRouteNameFromError(error)).toBeNull()
    })

    it('returns null for a non-allauth error', () => {
      expect(pendingFlowRouteNameFromError(new Error('network'))).toBeNull()
    })
  })

  describe('safeRelativePath', () => {
    // The open-redirect guard for `?next=`: a login that bounces the
    // shopper to an attacker's page after they authenticate is the
    // phishing shape this exists to stop. It parses the value the way
    // the browser parses a link, so what it allows is what is followed.
    it.each([
      ['/account', '/account'],
      ['/account?x=1', '/account?x=1'],
      ['/products/shoes#reviews', '/products/shoes#reviews'],
      ['  /account  ', '/account'],
      // A backslash is a slash to the browser: still this site.
      ['/account\\..\\evil', '/evil'],
    ])('allows the same-site path %j, as %j', (value, path) => {
      expect(safeRelativePath(value)).toBe(path)
    })

    it.each([
      ['protocol-relative', '//evil.com'],
      ['protocol-relative after whitespace', '  //evil.com'],
      ['a backslash (browsers read /\\ as //)', '/\\evil.com'],
      // The URL parser drops tabs and newlines before it reads the host:
      // a prefix check saw "/" then "\t", the browser sees "//evil.com".
      ['a tab between the slashes', '/\t/evil.com'],
      ['a newline between the slashes', '/\n/evil.com'],
      ['a tab before the slashes', '\t//evil.com'],
      // Dot segments collapse at the root: same origin to the parser,
      // `//evil.com` to the browser.
      ['a parent segment before the slashes', '/..//evil.com'],
      ['a current segment before the slashes', '/.//evil.com'],
      ['an encoded parent segment', '/%2e%2e//evil.com'],
      ['a segment undone before the slashes', '/a/..//evil.com'],
      ['a parent segment and a backslash', '/..\\/evil.com'],
      ['absolute http', 'http://evil.com'],
      ['absolute https', 'https://evil.com/account'],
      ['javascript:', 'javascript:alert(1)'],
      ['JavaScript: in mixed case', 'JaVaScRiPt:alert(1)'],
      ['data:', 'data:text/html,<script>alert(1)</script>'],
      ['vbscript:', 'vbscript:msgbox(1)'],
      ['a relative path', 'account'],
      ['empty', ''],
      ['whitespace only', '   '],
      ['undefined', undefined],
    ])('rejects %s', (_case, value) => {
      expect(safeRelativePath(value)).toBeUndefined()
    })
  })

  // Every reader of `next`: the site guard, and no way back to the form.
  describe('returnPath', () => {
    it.each([
      ['/cart', '/cart'],
      ['/en/products?sort=-createdAt', '/en/products?sort=-createdAt'],
      ['/account/orders/70', '/account/orders/70'],
    ])('brings the shopper back to %j', (value, path) => {
      expect(returnPath(value)).toBe(path)
    })

    it.each([
      ['another site', 'https://evil.example/'],
      ['another site, protocol-relative', '//evil.example'],
      ['another site, with a backslash', '/\\evil.example'],
      ['the sign-in page', '/account/login'],
      ['the sign-in page with a query', '/account/login?next=/cart'],
      ['the code sign-in in English', '/en/account/login/code'],
      ['the sign-up page', '/account/signup'],
      ['the passkey sign-up', '/account/signup/passkey/create'],
      ['a password reset key', '/account/password/reset/key/abc-123'],
      ['an email verification key', '/account/verify-email/abc-123'],
      ['a provider callback', '/account/provider/callback'],
      ['a two-step sign-in', '/account/2fa/authenticate/totp'],
      ['re-authentication', '/account/reauthenticate'],
      ['a value that is not one string', ['/cart', '/checkout']],
    ])('drops %s', (_case, value) => {
      expect(returnPath(value)).toBeUndefined()
    })
  })

  // Every writer of `next`: the page's path, its query only where the page
  // marks it view state.
  describe('returnTarget', () => {
    const at = (fullPath: string, meta: { signInReturn?: 'path-and-query' | 'nowhere' } = {}) => ({ path: fullPath.split('?')[0]!, fullPath, meta })

    it('carries the page\'s path alone by default, whatever its query holds', () => {
      expect(returnTarget(at('/checkout/success/0b7c?session_id=cs_live_secret&s=123&placed=1'))).toBe('/checkout/success/0b7c')
    })

    it('carries nothing from a page whose path is a one-time token', () => {
      expect(returnTarget(at('/email/unsubscribe/tok3n', { signInReturn: 'nowhere' }))).toBeUndefined()
    })

    it('keeps the query of a page that marks it view state, without its hash', () => {
      expect(returnTarget(at('/products?sort=-createdAt&inStock=true&page=2#top', { signInReturn: 'path-and-query' }))).toBe('/products?sort=-createdAt&inStock=true&page=2')
    })
  })

  describe('determineAuthChangeEvent', () => {
    const user = (id: number) => ({ id, email: `u${id}@shop.test`, username: `u${id}` })
    /** Signed in as user `id` with `methods` authentication methods behind the session. */
    const signedIn = (id = 1, meta: Partial<AllAuthAuthenticatedResponse['meta']> = {}, methods = 1): AllAuthAuthenticatedResponse => {
      const response = makeSessionResponse({
        user: user(id),
        methods: Array.from({ length: methods }, (_, i) => ({ method: 'password' as const, at: FIXTURE_EPOCH + i })),
      })
      return { ...response, meta: { ...response.meta, ...meta } }
    }
    const reauthRequired: AllAuthAuthenticationResponse = { status: 401, meta: { is_authenticated: true }, data: { flows: [] } }
    const signedOut = (flows: AllAuthFlow[] = []): AllAuthAuthenticationResponse =>
      ({ status: 401, meta: { is_authenticated: false }, data: { flows } })
    // Even one carrying a pending flow: a dead session is not a flow step.
    const gone: AllAuthSessionGoneResponse = { status: 410, meta: { is_authenticated: false }, data: { flows: [{ id: 'login', is_pending: true }] } }

    it.each([
      ['a torn-down session (410), whatever came before', gone, signedOut(), AuthChangeEvent.LOGGED_OUT],
      ['a sign-in that is the first answer of the page', signedIn(), null, AuthChangeEvent.LOGGED_IN],
      ['a sign-in after a signed-out answer', signedIn(), signedOut(), AuthChangeEvent.LOGGED_IN],
      ['a session that now asks to re-authenticate', reauthRequired, signedIn(), AuthChangeEvent.REAUTHENTICATION_REQUIRED],
      ['a re-authentication request on a fresh load', reauthRequired, null, AuthChangeEvent.REAUTHENTICATION_REQUIRED],
      ['a re-authentication that was asked for and given', signedIn(), reauthRequired, AuthChangeEvent.REAUTHENTICATED],
      ['a session that gained an authentication method', signedIn(1, {}, 2), signedIn(1, {}, 1), AuthChangeEvent.REAUTHENTICATED],
      ['a re-authentication still outstanding', reauthRequired, reauthRequired, AuthChangeEvent.REAUTHENTICATION_REQUIRED],
      ['a session that ended', signedOut(), signedIn(), AuthChangeEvent.LOGGED_OUT],
      ['an anonymous visitor who stays anonymous', signedOut(), signedOut(), AuthChangeEvent.LOGGED_OUT],
      ['an anonymous visitor who reached a new flow step', signedOut([{ id: 'login_by_code', is_pending: true }]), signedOut(), AuthChangeEvent.FLOW_UPDATED],
    ])('reports %s', (_case, next, previous, event) => {
      expect(determineAuthChangeEvent(next, previous, false)).toBe(event)
    })

    it('reports nothing for an unchanged session', () => {
      expect(determineAuthChangeEvent(signedIn(), signedIn(), true)).toBeNull()
    })

    // A page load reads the session of a shopper it already knows: not a
    // sign-in, or every load would send them to their account.
    it('reports nothing for the first answer of a shopper already signed in', () => {
      expect(determineAuthChangeEvent(signedIn(), undefined, true)).toBeNull()
    })

    // Another tab signed in: this one recorded a signed-out answer, then
    // synced the session before reading it.
    it('reports nothing for a session this tab already knows, whatever it answered before', () => {
      expect(determineAuthChangeEvent(signedIn(), signedOut(), true)).toBeNull()
    })

    it('reports nothing when another shopper\'s session takes this one\'s place', () => {
      // The auth plugin resets the account state on the swap; the page stays.
      expect(determineAuthChangeEvent(signedIn(2), signedIn(1), true)).toBeNull()
    })
  })

  describe('pickPreferredAuthenticatorType', () => {
    it.each([
      [['recovery_codes', 'totp', 'webauthn'], 'webauthn'],
      [['recovery_codes', 'totp'], 'totp'],
      [['recovery_codes'], 'recovery_codes'],
      [['sms'], 'sms'],
    ])('picks the strongest of %j', (types, expected) => {
      expect(pickPreferredAuthenticatorType(types)).toBe(expected)
    })

    it.each([[[]], [null], [undefined]])('has no preference among %j', (types) => {
      expect(pickPreferredAuthenticatorType(types)).toBeUndefined()
    })
  })

  describe('sortAuthenticatorTypes', () => {
    it('lists the factors strongest first, and the ones it does not know last', () => {
      expect(sortAuthenticatorTypes(['recovery_codes', 'sms', 'totp', 'webauthn'])).toEqual(['webauthn', 'totp', 'recovery_codes', 'sms'])
    })

    it('leaves the list it was given alone', () => {
      const types = ['recovery_codes', 'webauthn']

      sortAuthenticatorTypes(types)

      expect(types).toEqual(['recovery_codes', 'webauthn'])
    })

    it.each([[[]], [null], [undefined]])('has nothing to sort in %j', (types) => {
      expect(sortAuthenticatorTypes(types)).toEqual([])
    })
  })

  describe('pathForFlow', () => {
    it('routes a typed flow by its preferred authenticator, or the one asked for', () => {
      const flow: AllAuthFlow = { id: 'mfa_authenticate', is_pending: true, types: ['totp', 'webauthn'] }
      expect(pathForFlow(flow)).toBe('account-2fa-authenticate-webauthn')
      expect(pathForFlow(flow, 'totp')).toBe('account-2fa-authenticate-totp')
    })

    it('has no page for the external OAuth redirect', () => {
      expect(pathForFlow({ id: 'provider_redirect', is_pending: true })).toBeNull()
    })

    it('fails loudly for a flow with no page', () => {
      // An id a newer allauth could send: outside `Flow['id']` by definition.
      const unknownId = 'unheard_of' as string as AllAuthFlow['id']
      expect(() => pathForFlow({ id: unknownId, is_pending: true })).toThrow('Unknown path for flow: unheard_of')
    })

    it('lists the code by email at its first step, and at its next once a code is on its way', () => {
      expect(pathForFlow({ id: 'reauthenticate_by_code' })).toBe('account-reauthenticate-code')
      expect(pathForFlow({ id: 'reauthenticate_by_code', is_pending: true })).toBe('account-reauthenticate-code-confirm')
    })

    it('routes the pending flow of a response, and nothing without one', () => {
      expect(pathForPendingFlow(withFlows([{ id: 'verify_email', is_pending: true }]))).toBe('account-verify-email')
      expect(pathForPendingFlow(withFlows([{ id: 'verify_email' }]))).toBeNull()
    })
  })

  describe('reauthenticationPath', () => {
    it.each([
      ['the password when the account has one', [{ id: 'reauthenticate' }, { id: 'reauthenticate_by_code', recipients: [{ email: 'a@b.gr' }] }, { id: 'mfa_reauthenticate', types: ['totp'] }], 'account-reauthenticate'],
      ['a second factor before the code', [{ id: 'reauthenticate_by_code', recipients: [{ email: 'a@b.gr' }] }, { id: 'mfa_reauthenticate', types: ['totp', 'webauthn'] }], 'account-2fa-reauthenticate-webauthn'],
      ['the code when it is the only way', [{ id: 'reauthenticate_by_code', recipients: [{ email: 'a@b.gr' }] }], 'account-reauthenticate-code'],
    ] as const)('sends the shopper to %s', (_name, flows, expected) => {
      expect(reauthenticationPath([...flows] as AllAuthFlow[])).toBe(expected)
    })

    it('resumes a code that is already on its way, before any other way', () => {
      const flows: AllAuthFlow[] = [{ id: 'reauthenticate' }, { id: 'reauthenticate_by_code', is_pending: true }]

      expect(reauthenticationPath(flows)).toBe('account-reauthenticate-code-confirm')
    })

    it('finds no page when the answer lists no way, or none it knows', () => {
      expect(reauthenticationPath([])).toBeNull()
      expect(reauthenticationPath([{ id: 'a_way_from_a_later_release' } as never])).toBeNull()
      expect(reauthenticationPath([{ id: 'mfa_reauthenticate', types: ['a_later_factor'] } as never])).toBeNull()
    })

    it('passes over a way it has no page for, to the next', () => {
      expect(reauthenticationPath([{ id: 'a_way_from_a_later_release', is_pending: true } as never, { id: 'reauthenticate' }])).toBe('account-reauthenticate')
      expect(reauthenticationPath([{ id: 'mfa_reauthenticate', types: ['a_later_factor'] } as never, { id: 'reauthenticate_by_code' }])).toBe('account-reauthenticate-code')
    })
  })

  describe('reauthenticationRequiredFrom', () => {
    const refused = (body: unknown) => Object.assign(new Error('Forbidden'), { status: 403, data: body })

    it('reads Django\'s refusal as allauth\'s answer that asks for a confirmation', () => {
      const answer = reauthenticationRequiredFrom(refused({
        detail: 'Confirm it is you.',
        code: 'reauthentication_required',
        flows: [{ id: 'mfa_reauthenticate', types: ['totp'] }, { id: 'reauthenticate' }],
      }))

      expect(answer).toEqual({
        status: 401,
        data: { flows: [{ id: 'mfa_reauthenticate', types: ['totp'] }, { id: 'reauthenticate' }] },
        meta: { is_authenticated: true },
      })
      expect(authInfo(answer).requiresReauthentication).toBe(true)
    })

    it('keeps only the ways allauth\'s document names', () => {
      const answer = reauthenticationRequiredFrom(refused({
        detail: 'Confirm it is you.',
        code: 'reauthentication_required',
        flows: [{ id: 'a_way_from_a_later_release' }, { id: 'reauthenticate' }],
      }))

      expect(answer?.data.flows).toEqual([{ id: 'reauthenticate' }])
    })

    it.each([
      ['another refusal', { detail: 'Not yours.', code: 'permission_denied' }],
      ['a refusal that lists no way', { detail: 'Confirm it is you.', code: 'reauthentication_required', flows: [] }],
      ['a refusal that lists only ways it has no page for', { detail: 'Confirm it is you.', code: 'reauthentication_required', flows: [{ id: 'a_way_from_a_later_release' }] }],
      ['no body', undefined],
    ])('is null for %s', (_name, body) => {
      expect(reauthenticationRequiredFrom(refused(body))).toBeNull()
    })
  })
})
