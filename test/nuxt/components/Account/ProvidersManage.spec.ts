import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import ProvidersManage from '~/components/Account/ProvidersManage.vue'
import WebsideProvidersManage from '~/components/variants/webside/Account/ProvidersManage.vue'
import { trees } from '~~/test/helpers/trees'
import type { AllAuthProvider, AllAuthProviderAccount } from '~~/shared/openapi-allauth/types.gen'
import { asProxiedError, makeAllAuthConfig, makeBadResponse, makeProviderAccount, makeSocialProvider } from '~~/test/fixtures/allauth'

/**
 * The social accounts linked to the shopper's: a card per linked account
 * with "Disconnect", one per provider the store offers that is not
 * linked yet with "Connect" — only for a provider the storefront can
 * link (the token flow) — and the linked accounts of a provider the
 * store no longer offers, so they can still be unlinked. Nothing at all
 * when there is neither (`useProviderAccounts`, shared by both trees). The
 * default draws them as cards, webside as table rows. Mocked at `useAllAuthAccount` /
 * `useAllAuthAuthentication`; the store's providers are the real auth
 * store's `/config`.
 */
const { connectedThirdPartyProviderAccounts, disconnectThirdPartyProviderAccount, providerRedirect, toastAdd } = vi.hoisted(() => ({
  connectedThirdPartyProviderAccounts: vi.fn((): Promise<{ status: 200, data: AllAuthProviderAccount[] }> => Promise.resolve({ status: 200, data: [] })),
  disconnectThirdPartyProviderAccount: vi.fn((_body: { provider: string, account: string }): Promise<{ status: 200, data: AllAuthProviderAccount[] }> => Promise.resolve({ status: 200, data: [] })),
  providerRedirect: vi.fn((_provider: unknown, _process: unknown) => {}),
  toastAdd: vi.fn(),
}))
mockNuxtImport('useAllAuthAccount', () => () => ({ connectedThirdPartyProviderAccounts, disconnectThirdPartyProviderAccount }))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ providerRedirect }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

const GOOGLE = makeSocialProvider()
const FACEBOOK = makeSocialProvider({ id: 'facebook', name: 'Facebook', client_id: 'facebook-client-id' })
const REDIRECT_ONLY = makeSocialProvider({ id: 'acme', name: 'Acme', client_id: 'acme-client-id', flows: ['provider_redirect'] })

const GOOGLE_ACCOUNT = makeProviderAccount()
const WITHDRAWN_ACCOUNT = makeProviderAccount({ uid: '42', display: 'demo#4242', provider: { id: 'globex', name: 'Globex', flows: ['provider_redirect'] } })

function offer(...providers: AllAuthProvider[]) {
  useAuthStore().config = makeAllAuthConfig({ socialaccount: { providers } }).data
}

function link(...accounts: AllAuthProviderAccount[]) {
  connectedThirdPartyProviderAccounts.mockResolvedValue({ status: 200, data: accounts })
}

beforeEach(() => {
  clearNuxtData('providerAccounts')
  offer(GOOGLE, FACEBOOK, REDIRECT_ONLY)
  link(GOOGLE_ACCOUNT)
})

const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find(candidate => candidate.attributes('aria-label') === label)!

describe.each(trees(ProvidersManage, WebsideProvidersManage))('$tree Account/ProvidersManage', ({ tree, C }) => {
  async function mountProviders() {
    const wrapper = await mountSuspended(C, { route: false, attachTo: document.body })
    await flushPromises()
    return wrapper
  }

  /** One card per account in the default, one table row in webside. */
  const cards = (wrapper: VueWrapper) => wrapper.findAll(tree === 'default' ? 'li' : 'tbody tr').map(card => card.text())

  async function disconnectGoogle(wrapper: VueWrapper) {
    await button(wrapper, 'Αποσύνδεση του λογαριασμού Google shopper@example.com').trigger('click')
    await flushPromises()
  }

  it('shows each linked account, and a connect card for an offered provider it can link', async () => {
    const wrapper = await mountProviders()

    expect(cards(wrapper)).toEqual([
      'Googleshopper@example.comΑποσύνδεση',
      'FacebookΔεν έχει συνδεθείΣύνδεση',
    ])
  })

  it('keeps the accounts of a provider the store stopped offering, so they can be unlinked', async () => {
    link(GOOGLE_ACCOUNT, WITHDRAWN_ACCOUNT)

    const wrapper = await mountProviders()

    expect(cards(wrapper)).toContain('Globexdemo#4242Αποσύνδεση')
  })

  it('renders nothing when the store offers no provider and nothing is linked', async () => {
    offer()
    link()

    const wrapper = await mountProviders()

    expect(wrapper.find('section').exists()).toBe(false)
  })

  // Webside draws these as tables: an empty header cell names nothing.
  it.runIf(tree === 'webside')('names every column', async () => {
    const wrapper = await mountProviders()

    const headers = wrapper.findAll('th').map(header => header.text())
    expect(headers.length).toBeGreaterThanOrEqual(3)
    expect(headers.filter(header => header === '')).toEqual([])
  })

  it('connects through the storefront\'s own OAuth route, as a link and not a sign-in', async () => {
    const wrapper = await mountProviders()

    await button(wrapper, 'Σύνδεση λογαριασμού Facebook').trigger('click')

    expect(providerRedirect).toHaveBeenCalledExactlyOnceWith(FACEBOOK, 'connect')
  })

  it('takes one change at a time', async () => {
    disconnectThirdPartyProviderAccount.mockReturnValue(new Promise(() => {}))
    const wrapper = await mountProviders()

    await button(wrapper, 'Αποσύνδεση του λογαριασμού Google shopper@example.com').trigger('click')
    await button(wrapper, 'Σύνδεση λογαριασμού Facebook').trigger('click')

    expect(providerRedirect).not.toHaveBeenCalled()
    expect(button(wrapper, 'Σύνδεση λογαριασμού Facebook').attributes('disabled')).toBeDefined()
  })

  it('disconnects an account and shows the accounts allauth has left', async () => {
    disconnectThirdPartyProviderAccount.mockResolvedValue({ status: 200, data: [] })
    const wrapper = await mountProviders()

    await disconnectGoogle(wrapper)

    expect(disconnectThirdPartyProviderAccount).toHaveBeenCalledExactlyOnceWith({ provider: 'google', account: '104857600123' })
    expect(wrapper.text()).not.toContain('shopper@example.com')
    // Allauth answers the delete with the accounts left: no second request for them.
    expect(connectedThirdPartyProviderAccounts).toHaveBeenCalledOnce()
    expect(toastAdd).toHaveBeenCalledExactlyOnceWith({
      title: 'Ο λογαριασμός Google αποσυνδέθηκε',
      color: 'success',
    })
  })

  it('offers to connect the provider again once its account is gone', async () => {
    disconnectThirdPartyProviderAccount.mockResolvedValue({ status: 200, data: [] })
    const wrapper = await mountProviders()

    await disconnectGoogle(wrapper)

    expect(cards(wrapper)).toEqual([
      'GoogleΔεν έχει συνδεθείΣύνδεση',
      'FacebookΔεν έχει συνδεθείΣύνδεση',
    ])
  })

  it('keeps the account and says why when allauth refuses to unlink it', async () => {
    disconnectThirdPartyProviderAccount.mockRejectedValue(asProxiedError(makeBadResponse({ code: 'no_password', message: 'Your account has no password set up.' })))
    const wrapper = await mountProviders()

    await disconnectGoogle(wrapper)

    expect(wrapper.text()).toContain('shopper@example.com')
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'error' }))
    expect(toastAdd).not.toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
  })
})
