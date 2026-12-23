import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import ProviderList from '~/components/Account/Provider/List.vue'
import WebsideProviderList from '~/components/variants/webside/Account/Provider/List.vue'
import defaultSource from '~/components/Account/Provider/List.vue?raw'
import websideSource from '~/components/variants/webside/Account/Provider/List.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'
import type { AllAuthProvider } from '~~/shared/openapi-allauth/types.gen'
import { makeAllAuthConfig, makeSocialProvider } from '~~/test/fixtures/allauth'
import { trees } from '~~/test/helpers/trees'

/**
 * The social sign-in buttons (`useSocialProviders`, shared by both trees):
 * one per provider the store can actually sign anyone in with, never one
 * for a provider without credentials or one that offers only allauth's
 * redirect flow (GitHub, Discord), which Django serves no browser for.
 * Each button runs the storefront's own OAuth route. Mocked at
 * `useAllAuthAuthentication`. The refusal of marketing email a button keeps
 * is in `useMarketingOptOut.spec.ts`.
 */
const { providerRedirect } = vi.hoisted(() => ({
  providerRedirect: vi.fn((_provider: unknown) => {}),
}))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ providerRedirect }))

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('useRequestApi', () => () => api)

const GOOGLE = makeSocialProvider()
const FACEBOOK = makeSocialProvider({ id: 'facebook', name: 'Facebook', client_id: 'facebook-client-id' })
const GITHUB = makeSocialProvider({ id: 'github', name: 'GitHub', client_id: 'github-client-id', flows: ['provider_redirect'] })
const UNUSABLE = makeSocialProvider({ id: 'discord', name: 'Discord', client_id: '' })

function offer(...providers: AllAuthProvider[]) {
  useAuthStore().config = makeAllAuthConfig({ socialaccount: { providers } }).data
}

describe.each(trees(ProviderList, WebsideProviderList))('$tree Account/Provider/List', ({ C, tree }) => {
  async function mountList() {
    const wrapper = await mountSuspended(C, { route: false })
    await flushPromises()
    return wrapper
  }

  beforeEach(() => {
    offer(GOOGLE, FACEBOOK, GITHUB, UNUSABLE)
  })

  it('links the terms and privacy notice below the buttons only while a provider is usable', async () => {
    const wrapper = await mountList()
    const notice = wrapper.get('ul + p')
    const { t } = componentTexts(tree === 'default' ? defaultSource : websideSource, 'List.vue')
    const localePath = useLocalePath()

    expect(notice.text()).toBe(['before', 'terms', 'middle', 'privacy', 'after']
      .map(key => t(`terms.${key}`)).join(''))
    expect(notice.findAll('a').map(link => [link.text(), link.attributes('href'), link.attributes('target')])).toEqual([
      [t('terms.terms'), localePath('terms-of-use'), '_blank'],
      [t('terms.privacy'), localePath('privacy-policy'), '_blank'],
    ])

    offer(UNUSABLE)
    await flushPromises()
    expect(wrapper.findAll('ul, p')).toHaveLength(0)
  })

  it('draws a button for each provider that can sign someone in, and none for one without credentials or the token flow', async () => {
    const wrapper = await mountList()

    expect(wrapper.findAll('li button').map(button => button.attributes('aria-label') ?? button.text()))
      .toEqual(tree === 'default' ? ['Συνέχεια με Google', 'Facebook'] : ['Google', 'Facebook'])
    expect(wrapper.html()).not.toContain('GitHub')
    expect(wrapper.html()).not.toContain('Discord')
  })

  it.each([[0, GOOGLE], [1, FACEBOOK]])('starts the storefront\'s own OAuth route from button %i', async (index, provider) => {
    const wrapper = await mountList()

    await wrapper.findAll('li button')[index]!.trigger('click')

    expect(providerRedirect).toHaveBeenCalledExactlyOnceWith(provider)
  })

  it('has no buttons on a store with no provider', async () => {
    offer()

    const wrapper = await mountList()

    expect(wrapper.findAll('li button')).toHaveLength(0)
  })
})

/**
 * Google's button rules: its fill and stroke, and a label that names the
 * action, never "Google" alone. Webside draws the icon-only button the
 * same guidelines allow, so this is the default design's.
 */
describe('default Account/Provider/List: the Google button', () => {
  beforeEach(() => {
    offer(GOOGLE, FACEBOOK)
  })

  it('names the action, and leaves the other providers\' labels as they are', async () => {
    const wrapper = await mountSuspended(ProviderList, { route: false })
    await flushPromises()

    const [google, facebook] = wrapper.findAll('li button')
    expect(google!.text()).toBe('Συνέχεια με Google')
    expect(facebook!.text()).toBe('Facebook')
  })

  // happy-dom lays nothing out, so the column classes are the contract: two
  // columns of the sign-in column cut the label at any viewport width.
  it.each([
    ['one provider', [GOOGLE]],
    ['two providers', [GOOGLE, FACEBOOK]],
  ])('gives each button a whole row with %s', async (_name, providers) => {
    offer(...providers)

    const wrapper = await mountSuspended(ProviderList, { route: false })
    await flushPromises()

    expect(wrapper.get('ul').classes().filter(name => name.includes('grid-cols'))).toEqual(['grid-cols-1'])
  })

  it('sits on Google\'s own fill and stroke, and no other provider does', async () => {
    const wrapper = await mountSuspended(ProviderList, { route: false })
    await flushPromises()

    const [google, facebook] = wrapper.findAll('li button')
    expect(google!.classes()).toEqual(expect.arrayContaining(['bg-(--google-signin-fill)', 'ring-(--google-signin-stroke)']))
    expect(facebook!.classes()).not.toContain('bg-(--google-signin-fill)')
  })
})
