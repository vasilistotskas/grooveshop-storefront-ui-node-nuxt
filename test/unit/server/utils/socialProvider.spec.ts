/**
 * `/auth/<provider>` starts OAuth only for a provider the store offers:
 * the list its sign-in buttons draw, read from its allauth config. A
 * store that switched Facebook off (`SOCIAL_LOGIN_PROVIDERS = ["google"]`
 * on demo and webside, 2026-10-16) still sent shoppers through
 * Facebook's consent screen before.
 */
import { describe, expect, it } from 'vitest'
import type { AllAuthProvider } from '~~/shared/openapi-allauth/types.gen'
import { requireSocialProvider } from '~~/server/utils/socialProvider'
import { makeAllAuthConfig } from '~~/test/fixtures/allauth'
import { backend, createRequestEvent, jsonResponse } from '~~/test/helpers/nitro'

const GOOGLE: AllAuthProvider = { id: 'google', name: 'Google', flows: ['provider_redirect', 'provider_token'] }
const FACEBOOK: AllAuthProvider = { id: 'facebook', name: 'Facebook', flows: ['provider_redirect', 'provider_token'] }
const REDIRECT_ONLY: AllAuthProvider = { id: 'acme', name: 'Acme', client_id: 'acme-app', flows: ['provider_redirect'] }

function offering(...providers: AllAuthProvider[]) {
  backend.reply(makeAllAuthConfig({ socialaccount: { providers } }))
}

const check = (provider: string) => requireSocialProvider(createRequestEvent({ host: 'demo.test' }), provider)

describe('requireSocialProvider', () => {
  it('lets the flow start for a provider the store offers', async () => {
    offering(GOOGLE)

    await expect(check('google')).resolves.toBeUndefined()
  })

  it('answers 404 for a provider the store does not list', async () => {
    offering(GOOGLE)

    await expect(check('facebook')).rejects.toMatchObject({ statusCode: 404 })
  })

  it('answers 404 for a listed provider without a client id, which has no button', async () => {
    offering(GOOGLE, { ...FACEBOOK, client_id: '' })

    await expect(check('facebook')).rejects.toMatchObject({ statusCode: 404 })
  })

  it('answers 404 for a listed provider that offers only the redirect flow, which has no button', async () => {
    offering(GOOGLE, REDIRECT_ONLY)

    await expect(check('acme')).rejects.toMatchObject({ statusCode: 404 })
  })

  it('answers 404 when the store has social sign-in off altogether', async () => {
    backend.reply(makeAllAuthConfig({ socialaccount: undefined }))

    await expect(check('google')).rejects.toMatchObject({ statusCode: 404 })
  })

  it('asks the store the request is for', async () => {
    offering(GOOGLE)

    await check('google')

    expect(backend.lastRequest.path).toBe('http://backend.test/_allauth/app/v1/config')
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('demo.test')
  })

  it('fails rather than starting a flow when the config cannot be read', async () => {
    backend.reply(jsonResponse({ detail: 'boom' }, 500))

    await expect(check('google')).rejects.toMatchObject({ statusCode: 500 })
  })
})
