/**
 * Every address of Meta's Graph API that sign-in with Facebook uses names
 * one version. The route named v20.0 in two of them, which Meta ended in
 * September 2026, and left the third to the library's default. Run on
 * nuxt-auth-utils' own handler, since it is what builds the addresses.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineOAuthFacebookEventHandler } from '~~/node_modules/nuxt-auth-utils/dist/runtime/server/lib/oauth/facebook.js'
import { makeAllAuthConfig } from '~~/test/fixtures/allauth'
import { backend, callRoute, setRuntimeConfig } from '~~/test/helpers/nitro'

const STATE = 'the-state'
/** Django, as the harness's runtime config names it. */
const DJANGO = 'http://backend.test'

async function facebook(query = '', headers: Record<string, string> = {}) {
  const { default: handler } = await import('~~/server/routes/auth/facebook.get')
  return callRoute(handler, { route: '/auth/facebook', url: `/auth/facebook${query}`, host: 'demo.test', headers })
}

/** The addresses asked outside the platform, without their query. */
const askedOutside = () => backend.requests
  .filter(({ url }) => url.origin !== DJANGO)
  .map(({ path }) => path)

beforeEach(() => {
  vi.stubEnv('NUXT_OAUTH_FACEBOOK_CLIENT_ID', 'app-id')
  vi.stubEnv('NUXT_OAUTH_FACEBOOK_CLIENT_SECRET', 'app-secret')
  // What nuxt-auth-utils declares (its module.mjs).
  setRuntimeConfig({ auth: { trustForwardedHost: false } })
  vi.stubGlobal('defineOAuthFacebookEventHandler', defineOAuthFacebookEventHandler)
  backend.reply(({ url }) => {
    if (url.origin === DJANGO) {
      return makeAllAuthConfig({ socialaccount: { providers: [{ id: 'facebook', name: 'Facebook', client_id: 'app-id', flows: ['provider_token'] }] } })
    }
    return url.pathname.endsWith('/access_token') ? { access_token: 'token' } : { id: '1', name: 'Shopper' }
  })
})

describe('sign-in with Facebook', () => {
  it('sends the shopper to the sign-in page of Graph API v27.0', async () => {
    const response = await facebook()

    expect(response.status).toBe(302)
    const { origin, pathname, searchParams } = new URL(response.headers.get('location')!)
    expect(origin + pathname).toBe('https://www.facebook.com/v27.0/dialog/oauth')
    expect(searchParams.get('client_id')).toBe('app-id')
    expect(searchParams.get('scope')).toBe('email public_profile')
  })

  it('asks the same version for the token and the profile', async () => {
    const response = await facebook(`?code=the-code&state=${STATE}`, { cookie: `nuxt-auth-state=${STATE}` })

    expect(response.status).toBe(302)
    expect(askedOutside()).toEqual([
      'https://graph.facebook.com/v27.0/oauth/access_token',
      'https://graph.facebook.com/v27.0/me',
    ])
  })
})
