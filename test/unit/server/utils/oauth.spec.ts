import type { RequestEvent } from 'nuxt/server'
import { describe, expect, it } from 'vitest'
import {
  captureOAuthProcess,
  OAUTH_PROCESS_COOKIE,
  readAndClearOAuthProcess,
  redirectOAuthError,
  storeOAuthTokensAndRedirect,
} from '~~/server/utils/oauth'
import { endUserSession, requestBeganAt } from '~~/server/utils/userSession'
import { createRequestEvent, testSession } from '~~/test/helpers/nitro'

function processCookie(event: RequestEvent): string | undefined {
  return event.res.headers.getSetCookie().find(cookie => cookie.startsWith(`${OAUTH_PROCESS_COOKIE}=`))
}

function redirectOf(event: RequestEvent) {
  return { status: event.res.status, location: new URL(String(event.res.headers.get('location')), 'https://shop.test') }
}

const withProcessCookie = (value: string) => createRequestEvent({ headers: { cookie: `${OAUTH_PROCESS_COOKIE}=${value}` } })

describe('captureOAuthProcess', () => {
  it.each([
    [{ process: 'connect' }, 'connect'],
    [{ process: 'login' }, 'login'],
    [{}, 'login'],
    [{ process: 'signup-as-admin' }, 'login'],
  ])('remembers %j as "%s" for five minutes, httpOnly', (query, stored) => {
    const event = createRequestEvent()

    captureOAuthProcess(event, query)

    const cookie = processCookie(event)!
    expect(cookie.split(';')[0]).toBe(`${OAUTH_PROCESS_COOKIE}=${stored}`)
    expect(cookie).toMatch(/Max-Age=300(;|$)/)
    expect(cookie).toMatch(/HttpOnly/)
    expect(cookie).toMatch(/SameSite=Lax/)
  })

  it.each([
    ['the provider callback (code)', { code: 'auth-code' }],
    ['a provider error', { error: 'access_denied' }],
  ])('leaves the cookie alone on %s', (_label, query) => {
    const event = createRequestEvent()

    captureOAuthProcess(event, { ...query, process: 'connect' })

    expect(processCookie(event)).toBeUndefined()
  })
})

describe('readAndClearOAuthProcess', () => {
  it.each(['login', 'connect'])('returns the remembered "%s" and deletes the cookie', (value) => {
    const event = withProcessCookie(value)

    expect(readAndClearOAuthProcess(event)).toBe(value)
    expect(processCookie(event)).toMatch(/Max-Age=0/)
  })

  it('answers "login" when nothing was remembered', () => {
    expect(readAndClearOAuthProcess(createRequestEvent())).toBe('login')
  })

  // The cookie is httpOnly and ours, but a client (or a sibling
  // subdomain's cookie on the parent domain) can send any value.
  it.each(['admin', 'Connect', ''])('reads a cookie that is neither process, %j, as "login"', (value) => {
    expect(readAndClearOAuthProcess(withProcessCookie(value))).toBe('login')
  })
})

describe('storeOAuthTokensAndRedirect', () => {
  it('stores the provider tokens in the encrypted session and redirects to the callback page', async () => {
    const event = createRequestEvent()

    await storeOAuthTokensAndRedirect(event, 'google', { access_token: 'acc', id_token: 'id' }, 'client-1', 'login')

    expect(testSession.data).toEqual({
      secure: { oauthParams: { provider: 'google', access_token: 'acc', id_token: 'id', client_id: 'client-1', process: 'login' }, generation: expect.any(String) },
    })
    const { status, location } = redirectOf(event)
    expect(status).toBe(302)
    expect(location.pathname).toBe('/account/provider/callback')
    expect(Object.fromEntries(location.searchParams)).toEqual({ provider: 'google', process: 'login' })
    // Tokens never travel in the URL.
    expect(location.search).not.toContain('acc')
  })

  it('lands on the failure when the shopper has signed out since: nothing is stored', async () => {
    const before = { user: { id: 7 }, secure: { sessionToken: 'session-1', generation: 'before' } }
    testSession.set(before)
    const event = createRequestEvent()
    requestBeganAt(event)
    await endUserSession(createRequestEvent({ method: 'DELETE' }), 'moved')
    testSession.set(before)

    await storeOAuthTokensAndRedirect(event, 'google', { access_token: 'acc' }, 'client-1', 'login')

    expect(Object.fromEntries(redirectOf(event).location.searchParams)).toEqual({ provider: 'google', error: 'oauth_error' })
    expect(event.res.headers.getSetCookie().filter(cookie => cookie.startsWith('nuxt-auth-session='))).toEqual([])
  })

  it('drops null tokens and a missing client id instead of storing them', async () => {
    await storeOAuthTokensAndRedirect(createRequestEvent(), 'facebook', { access_token: 'acc', id_token: null }, undefined, 'connect')

    expect(testSession.data.secure.oauthParams).toEqual({ provider: 'facebook', access_token: 'acc', process: 'connect' })
  })

  it('keeps a signed-in user\'s session for a connect flow (a bare replace forced a re-login)', async () => {
    testSession.set({ user: { id: 7 }, secure: { sessionToken: 'session-1', accessToken: 'knox-1' } })

    await storeOAuthTokensAndRedirect(createRequestEvent(), 'google', { access_token: 'acc' }, 'client-1', 'connect')

    expect(testSession.data).toMatchObject({
      user: { id: 7 },
      secure: { sessionToken: 'session-1', accessToken: 'knox-1', oauthParams: { provider: 'google', process: 'connect' } },
    })
  })
})

describe('redirectOAuthError', () => {
  it.each(['google', 'facebook'])('forgets the process and sends the %s user to the callback page with the error', async (provider) => {
    const event = withProcessCookie('connect')

    await redirectOAuthError(event, provider)

    expect(processCookie(event)).toMatch(/Max-Age=0/)
    const { status, location } = redirectOf(event)
    expect(status).toBe(302)
    expect(location.pathname).toBe('/account/provider/callback')
    expect(Object.fromEntries(location.searchParams)).toEqual({ provider, error: 'oauth_error' })
  })
})
