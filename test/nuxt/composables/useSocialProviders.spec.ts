import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { AllAuthProvider } from '~~/shared/openapi-allauth/types.gen'
import { makeAllAuthConfig } from '~~/test/fixtures/allauth'

/**
 * allauth lists every provider the store has an app row for, credentials
 * or not, each with the flows it offers. The sign-in and sign-up pages draw
 * only the ones that can sign someone in, and nothing at all (no divider)
 * when none can. Google and Facebook offer the token flow the storefront
 * signs in with; GitHub and Discord only the redirect flow, which Django
 * serves no browser for (`HEADLESS_CLIENTS = ("app",)`).
 */
const withProviders = (...providers: { id: string, client_id?: string, flows?: AllAuthProvider['flows'] }[]) =>
  makeAllAuthConfig({
    socialaccount: { providers: providers.map(provider => ({ name: provider.id, flows: ['provider_redirect', 'provider_token'], ...provider })) },
  }).data

describe('useSocialProviders', () => {
  beforeEach(() => {
    useAuthStore().config = undefined
  })

  it('keeps the providers with credentials and drops the ones without', () => {
    useAuthStore().config = withProviders({ id: 'google', client_id: 'google-app' }, { id: 'facebook', client_id: '' })

    const { providers, hasProviders } = useSocialProviders()

    expect(providers.value.map(provider => provider.id)).toEqual(['google'])
    expect(hasProviders.value).toBe(true)
  })

  it('keeps a provider listed without a client id: allauth sends one for OAuth2 providers only', () => {
    useAuthStore().config = withProviders({ id: 'google' })

    expect(useSocialProviders().providers.value.map(provider => provider.id)).toEqual(['google'])
  })

  it('drops a provider that offers only the redirect flow', () => {
    useAuthStore().config = withProviders(
      { id: 'google', client_id: 'google-app' },
      { id: 'github', client_id: 'github-app', flows: ['provider_redirect'] },
      { id: 'discord', client_id: 'discord-app', flows: ['provider_redirect'] },
    )

    expect(useSocialProviders().providers.value.map(provider => provider.id)).toEqual(['google'])
  })

  it('signs in through the storefront\'s own OAuth route', () => {
    const replace = vi.fn()
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, replace } as Location)
    useAuthStore().config = withProviders({ id: 'facebook', client_id: 'facebook-app' })
    const { providers, signIn } = useSocialProviders()

    signIn(providers.value[0]!)

    expect(replace).toHaveBeenCalledExactlyOnceWith('/auth/facebook?process=login')
  })

  it('offers none when no provider has credentials', () => {
    useAuthStore().config = withProviders({ id: 'google', client_id: '' })

    expect(useSocialProviders().hasProviders.value).toBe(false)
  })

  it('offers none before the allauth config has loaded', () => {
    const { providers, hasProviders } = useSocialProviders()

    expect(providers.value).toEqual([])
    expect(hasProviders.value).toBe(false)
  })
})
