import { H3Error } from 'h3'
import { describe, expect, it } from 'vitest'
import {
  createHeaders,
  fetchUserData,
  getAllAuthAccessToken,
  getAllAuthHeaders,
  processAllAuthSession,
  readUserSession,
  requestHasSession,
  requireAllAuthAccessToken,
  storeAllAuthTokens,
} from '~~/server/utils/auth'
import { writeUserSession } from '~~/server/utils/userSession'
import type { RequestEvent } from 'nuxt/server'
import { backend, createRequestEvent, jsonResponse, setRuntimeConfig, testSession } from '~~/test/helpers/nitro'
import { clearUserSession } from '~~/test/helpers/nitro/runtime'
import type { TestRequest } from '~~/test/helpers/nitro'
import { zAllAuthAuthenticatedResponse } from '~~/shared/openapi-allauth/zod.gen'
import type { AllAuthResponse } from '~~/shared/types/allAuth'

/** Run `fn` with a request to shop.test (see `createRequestEvent`). */
function inRequest<T>(fn: (event: RequestEvent) => T, req: TestRequest = {}): T {
  return fn(createRequestEvent(req))
}

/** A `UserDetails` as Django serialises it (parsed by the real `zUserDetails` below). */
function userDetails(overrides: Record<string, unknown> = {}) {
  return {
    pk: 7,
    id: 7,
    email: 'maria@example.test',
    firstName: 'Maria',
    username: 'maria',
    twitter: null,
    linkedin: null,
    facebook: null,
    instagram: null,
    website: null,
    youtube: null,
    github: null,
    isActive: true,
    isStaff: false,
    isSuperuser: false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    uuid: '00000000-0000-4000-8000-000000000007',
    mainImagePath: '',
    ...overrides,
  }
}

/** The allauth login success `processAllAuthSession` receives, parsed by the real `zAllAuthAuthenticatedResponse`. */
function loginResponse(meta: Partial<AllAuthResponse['meta']>): AllAuthResponse {
  return zAllAuthAuthenticatedResponse.parse({
    status: 200,
    data: { user: { id: 7, display: 'maria', has_usable_password: true }, methods: [] },
    meta: { is_authenticated: true, ...meta },
  })
}

describe('createHeaders', () => {
  it('sends JSON, the request host, the page locale and no credentials by default', () => {
    const headers = inRequest(event => createHeaders(event), { context: { locale: 'en' } })

    expect(headers).toMatchObject({
      'Content-Type': 'application/json',
      'X-Forwarded-Host': 'shop.test',
      'X-Language': 'en',
    })
    expect(headers).not.toHaveProperty('X-Session-Token')
    expect(headers).not.toHaveProperty('Authorization')
  })

  it('falls back to the default locale when the request has none', () => {
    expect(inRequest(event => createHeaders(event))['X-Language']).toBe('el')
  })

  it('forwards the request host, never a spoofed X-Forwarded-Host', () => {
    const headers = inRequest(event => createHeaders(event), { host: 'webside.gr', headers: { 'x-forwarded-host': 'evil.example' } })

    expect(headers['X-Forwarded-Host']).toBe('webside.gr')
  })

  it('sends the session token and the access token when given', () => {
    const headers = inRequest(event => createHeaders(event, 'session-1', 'knox-1'))

    expect(headers['X-Session-Token']).toBe('session-1')
    expect(headers['Authorization']).toBe('Bearer knox-1')
  })

  it.each([['empty', ''], ['null', null], ['undefined', undefined]])('omits %s tokens', (_label, token) => {
    const headers = inRequest(event => createHeaders(event, token, token))

    expect(headers).not.toHaveProperty('X-Session-Token')
    expect(headers).not.toHaveProperty('Authorization')
  })

  it('merges in who the visitor is (clientIdentityHeaders)', () => {
    const headers = inRequest(event => createHeaders(event), { headers: { 'user-agent': 'UA/1', 'cf-connecting-ip': '203.0.113.9' } })

    expect(headers).toMatchObject({ 'User-Agent': 'UA/1', 'X-Real-IP': '203.0.113.9' })
  })

  /**
   * `apiBaseUrl` is the in-cluster Service over plain HTTP, so a call
   * without `X-Forwarded-Proto: https` gets a 301 to the public host and
   * ofetch follows it out of the cluster (a basic-auth 401 on staging, a
   * Nuxt 404 in production). The header comes from the site's public
   * scheme whenever the request itself is not https.
   */
  it.each([
    ['an https request', { 'x-forwarded-proto': 'https' }, 'http://localhost:3000', 'https'],
    ['an http request on an https site', {}, 'https://platform.test', 'https'],
    ['an http request on a local http site', {}, 'http://localhost:3000', 'http'],
  ])('sends X-Forwarded-Proto for %s', (_label, requestHeaders, baseUrl, expected) => {
    setRuntimeConfig({ public: { baseUrl } })

    expect(inRequest(event => createHeaders(event), { headers: requestHeaders })['X-Forwarded-Proto']).toBe(expected)
  })
})

describe('requestHasSession', () => {
  // Reading a session on a request that has none MINTS one and sets a
  // cookie (`nuxt/server` getSession), which put a session cookie on every
  // anonymous page and kept every page out of the edge cache.
  it('is false for a request without the session cookie, and sets no cookie', () => {
    const event = createRequestEvent()

    expect(requestHasSession(event)).toBe(false)
    expect(event.res.headers.get('set-cookie')).toBeNull()
  })

  it('finds nuxt-auth-utils\' session cookie', () => {
    expect(requestHasSession(createRequestEvent({ headers: { cookie: 'nuxt-auth-session=Fe26.2**sealed' } }))).toBe(true)
  })

  it('does not take a session from a request header: nuxt-auth-utils 0.6 reads only the cookie', () => {
    expect(requestHasSession(createRequestEvent({ headers: { 'x-nuxt-auth-session-session': 'Fe26.2**sealed' } }))).toBe(false)
  })

  it('does not take the app\'s own `nuxt-session` cookie for the shopper\'s session', () => {
    expect(requestHasSession(createRequestEvent({ headers: { cookie: 'nuxt-session=Fe26.2**sealed' } }))).toBe(false)
  })

  it('counts a session written earlier in the same request, before its cookie is sent', async () => {
    const event = createRequestEvent()

    await writeUserSession(event, () => ({ secure: { sessionToken: 'session-1' } }))

    expect(requestHasSession(event)).toBe(true)
  })

  it('does not count a session cleared earlier in the same request: its cookie is the expiring one', async () => {
    const event = createRequestEvent()
    await writeUserSession(event, () => ({ secure: { sessionToken: 'session-1' } }))

    await clearUserSession(event)

    const sessionCookies = event.res.headers.getSetCookie().filter(cookie => cookie.startsWith('nuxt-auth-session='))
    expect(sessionCookies).toEqual([expect.stringMatching(/^nuxt-auth-session=;/)])
    expect(requestHasSession(event)).toBe(false)
  })

  it('finds the cookie under the name runtimeConfig.session.name gives it (NUXT_SESSION_NAME)', () => {
    setRuntimeConfig({ session: { name: 'shop-session' } })

    expect(requestHasSession(createRequestEvent({ headers: { cookie: 'shop-session=Fe26.2**sealed' } }))).toBe(true)
    expect(requestHasSession(createRequestEvent({ headers: { cookie: 'nuxt-auth-session=Fe26.2**sealed' } }))).toBe(false)
  })

  it('fails loudly when the session is not configured, rather than guessing a name', () => {
    setRuntimeConfig({ session: { name: '' } })

    expect(() => requestHasSession(createRequestEvent())).toThrow('runtimeConfig.session.name is not set')
  })
})

describe('readUserSession', () => {
  it('reads nothing and creates no session for a visitor who has none', async () => {
    await expect(inRequest(event => readUserSession(event))).resolves.toEqual({})
    expect(testSession.minted).toBe(0)
  })

  it('reads the session a visitor sends', async () => {
    testSession.set({ user: { id: 7 } })

    await expect(inRequest(event => readUserSession(event))).resolves.toMatchObject({ user: { id: 7 } })
  })

  it('reads a session written earlier in the same request', async () => {
    const event = createRequestEvent()
    await writeUserSession(event, () => ({ secure: { sessionToken: 'session-1' } }))

    await expect(readUserSession(event)).resolves.toMatchObject({ secure: { sessionToken: 'session-1' } })
  })
})

describe('session token readers', () => {
  it('create no session for a visitor who has none', async () => {
    await inRequest(event => getAllAuthHeaders(event))
    await inRequest(event => getAllAuthAccessToken(event))

    expect(testSession.minted).toBe(0)
  })

  it('read the tokens from the encrypted session', async () => {
    testSession.set({ secure: { sessionToken: 'session-1', accessToken: 'knox-1' } })

    await expect(inRequest(event => getAllAuthAccessToken(event))).resolves.toBe('knox-1')
  })

  it('read undefined from an anonymous session', async () => {
    await expect(inRequest(event => getAllAuthAccessToken(event))).resolves.toBeUndefined()
  })

  it('getAllAuthAccessToken takes a signed-in session that lost its token for no guest', async () => {
    testSession.set({ user: { id: 7 }, secure: { sessionToken: 'session-1' } })

    await expect(inRequest(event => getAllAuthAccessToken(event))).rejects.toMatchObject({ statusCode: 401 })
  })

  it('getAllAuthAccessToken takes an explicit event outside a bound request', async () => {
    testSession.set({ secure: { accessToken: 'knox-1' } })

    await expect(getAllAuthAccessToken(createRequestEvent())).resolves.toBe('knox-1')
  })

  it('getAllAuthHeaders is createHeaders with the stored tokens', async () => {
    testSession.set({ secure: { sessionToken: 'session-1', accessToken: 'knox-1' } })

    const headers = await inRequest(event => getAllAuthHeaders(event))

    expect(headers).toMatchObject({ 'X-Session-Token': 'session-1', 'Authorization': 'Bearer knox-1', 'X-Forwarded-Host': 'shop.test' })
  })
})

describe('requireAllAuthAccessToken', () => {
  it('returns the access token of a signed-in session', async () => {
    testSession.set({ user: { id: 7 }, secure: { accessToken: 'knox-1' } })

    await expect(inRequest(event => requireAllAuthAccessToken(event))).resolves.toBe('knox-1')
  })

  it('rejects an anonymous session with 401', async () => {
    await expect(inRequest(event => requireAllAuthAccessToken(event))).rejects.toMatchObject({ statusCode: 401 })
  })

  it('rejects a signed-in session without an access token with 401 "Access token required"', async () => {
    testSession.set({ user: { id: 7 }, secure: { sessionToken: 'session-1' } })

    const error = await inRequest(event => requireAllAuthAccessToken(event)).catch((caught: H3Error) => caught)

    expect(error).toBeInstanceOf(H3Error)
    expect(error).toMatchObject({ statusCode: 401, statusMessage: 'Access token required' })
  })
})

describe('storeAllAuthTokens', () => {
  const PENDING = { status: 200 as const, data: {}, meta: {} }

  it('stores the tokens allauth returned, keeping the rest of the session', async () => {
    testSession.set({ oauthState: 'x', secure: { sessionToken: 'old', accessToken: 'old-knox' } })

    await inRequest(event => storeAllAuthTokens(event, { ...PENDING, meta: { session_token: 'new', access_token: 'new-knox' } }))

    expect(testSession.data).toEqual({ oauthState: 'x', secure: { sessionToken: 'new', accessToken: 'new-knox', generation: expect.any(String) } })
  })

  it('leaves the session untouched when there is no token anywhere', async () => {
    testSession.set({ keep: true })

    await inRequest(event => storeAllAuthTokens(event, PENDING))

    expect(testSession.data).toEqual({ keep: true })
    expect(backend.requests).toEqual([])
  })
})

describe('processAllAuthSession', () => {
  it('loads the user once login returns an access token', async () => {
    backend.reply(userDetails())

    await inRequest(event => processAllAuthSession(event, loginResponse({ access_token: 'knox-1', session_token: 's' })))

    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/user/account/7')
    expect(testSession.data.user).toMatchObject({ id: 7, email: 'maria@example.test' })
  })

  it('loads the user for an authenticated session without a new token', async () => {
    testSession.set({ secure: { sessionToken: 'session-1' } })
    backend.reply(userDetails())

    await inRequest(event => processAllAuthSession(event, loginResponse({ is_authenticated: true })))

    expect(testSession.data.user).toMatchObject({ id: 7 })
  })

  it.each([
    ['a friend\'s invitation', 'referral-code', 'AB12CD34EF'],
    ['a refusal of marketing email', 'marketing-opt-out', 'refused'],
  ])('drops %s once somebody is signed in: it has no further use', async (_what, name, value) => {
    testSession.set({ secure: { sessionToken: 'session-1' } })
    backend.reply(userDetails())
    const event = createRequestEvent({ headers: { cookie: `${name}=${value}` } })

    await processAllAuthSession(event, loginResponse({ is_authenticated: true }))

    expect(event.res.headers.getSetCookie().filter(cookie => cookie.startsWith(`${name}=`)))
      .toEqual([expect.stringContaining('Max-Age=0')])
  })

  it('keeps both for a visitor who is not signed in yet', async () => {
    const event = createRequestEvent({ headers: { cookie: 'referral-code=AB12CD34EF; marketing-opt-out=refused' } })

    await processAllAuthSession(event, loginResponse({ is_authenticated: false }))

    expect(event.res.headers.getSetCookie().filter(cookie => /^(?:referral-code|marketing-opt-out)=/.test(cookie))).toEqual([])
  })

  it('does not load a user for an unauthenticated response', async () => {
    await inRequest(event => processAllAuthSession(event, loginResponse({ is_authenticated: false, session_token: 's' })))

    expect(backend.requests).toEqual([])
  })
})

describe('fetchUserData', () => {
  it('asks for the user as the tenant with the Knox token, and replaces the session user', async () => {
    testSession.set({ user: { id: 7, staleField: 'old' }, secure: { sessionToken: 's', accessToken: 'knox-1' } })
    backend.reply(userDetails())

    const user = await inRequest(
      event => fetchUserData(event, loginResponse({ access_token: 'knox-1' })),
      { host: 'webside.gr', headers: { 'x-forwarded-host': 'evil.example', 'x-forwarded-proto': 'https' }, context: { locale: 'en' } },
    )

    const request = backend.lastRequest
    expect(request.method).toBe('GET')
    expect(request.headers.get('authorization')).toBe('Bearer knox-1')
    expect(request.headers.get('x-forwarded-host')).toBe('webside.gr')
    expect(request.headers.get('x-forwarded-proto')).toBe('https')
    expect(request.headers.get('x-language')).toBe('en')
    expect(user).toMatchObject({ id: 7, email: 'maria@example.test' })
    // Written whole, not a merge: the stale key is gone, `secure` carried over.
    expect(testSession.data.user).not.toHaveProperty('staleField')
    expect(testSession.data.secure).toEqual({ sessionToken: 's', accessToken: 'knox-1' })
  })

  it('uses the stored session headers for an authenticated response without any token', async () => {
    testSession.set({ secure: { sessionToken: 'session-1' } })
    backend.reply(userDetails())

    await inRequest(event => fetchUserData(event, loginResponse({ is_authenticated: true })))

    expect(backend.lastRequest.headers.get('x-session-token')).toBe('session-1')
    expect(backend.lastRequest.headers.has('authorization')).toBe(false)
  })

  it('rejects a user payload that drifted from zUserDetails and leaves the session alone', async () => {
    testSession.set({ user: { id: 7 } })
    backend.reply(userDetails({ email: 'not-an-email' }))

    await expect(inRequest(event => fetchUserData(event, loginResponse({ access_token: 'k' })))).rejects.toMatchObject({ statusCode: 422 })
    expect(testSession.data).toEqual({ user: { id: 7 } })
  })

  it('lets an upstream failure through', async () => {
    backend.reply(jsonResponse({ detail: 'Not found.' }, 404))

    await expect(inRequest(event => fetchUserData(event, loginResponse({ access_token: 'k' })))).rejects.toMatchObject({ statusCode: 404 })
  })
})
