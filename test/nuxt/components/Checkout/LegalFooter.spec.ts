import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import LegalFooter from '~/components/Checkout/LegalFooter.vue'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The checkout's foot: terms, privacy (every store is seeded them) and the
 * withdrawal function always, the return policy only when the store
 * published one, the merchant's phone and email when it has them, and the cookie
 * settings when the store sets an optional service (the banner says the choice
 * can be withdrawn from the bottom of every page, and this page has no site
 * footer).
 */
const NO_SERVICE = { gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: '', openaiPixelId: '', clarityProjectId: '' }

const { state } = vi.hoisted(() => ({
  state: { slugs: [] as string[], phone: '', email: '' },
}))

mockNuxtImport('useFooterContentPages', () => () => ({
  links: computed(() => []),
  published: computed(() => new Set(state.slugs)),
}))
mockNuxtImport('useMerchantIdentity', () => () => ({
  identity: computed(() => ({ phone: state.phone, email: state.email })),
}))

const mount = () => mountSuspended(LegalFooter, { route: false })
const links = (wrapper: Awaited<ReturnType<typeof mount>>) =>
  wrapper.findAll('a').map(a => ({ text: a.text(), href: a.attributes('href') }))

describe('Checkout/LegalFooter', () => {
  beforeEach(() => {
    state.slugs = []
    state.phone = ''
    state.email = ''
    setTenant({ ...NO_SERVICE, metaPixelId: '123456789' })
    useCookieControl().isModalActive.value = false
  })

  it('links the terms, the privacy policy and the withdrawal function on every store', async () => {
    const wrapper = await mount()

    expect(links(wrapper)).toEqual([
      { text: 'Όροι χρήσης', href: '/terms-of-use' },
      { text: 'Πολιτική απορρήτου', href: '/privacy-policy' },
      { text: 'Υπαναχώρηση από τη σύμβαση εδώ', href: '/withdrawal' },
    ])
  })

  it('links the return policy once the store has published one', async () => {
    state.slugs = ['terms', 'privacy', 'return-policy']

    const wrapper = await mount()

    expect(links(wrapper)).toContainEqual({ text: 'Πολιτική επιστροφών', href: '/return-policy' })
  })

  it('offers the merchant\'s phone as a call link', async () => {
    state.phone = '+30 2310 000000'

    const wrapper = await mount()

    expect(links(wrapper)).toContainEqual({ text: 'Βοήθεια: +30 2310 000000', href: 'tel:+302310000000' })
  })

  it('offers the merchant\'s email as a link to write to', async () => {
    state.email = 'store@example.com'

    const wrapper = await mount()

    expect(links(wrapper)).toContainEqual({ text: 'store@example.com', href: 'mailto:store@example.com' })
  })

  it('opens the cookie preferences from a button on the foot', async () => {
    const wrapper = await mount()
    await flushPromises()

    const button = wrapper.findAll('button').find(candidate => candidate.text() === 'Ρυθμίσεις cookies')!
    await button.trigger('click')

    expect(useCookieControl().isModalActive.value).toBe(true)
  })

  it('has no cookie settings for a store with no optional service', async () => {
    setTenant(NO_SERVICE)

    const wrapper = await mount()
    await flushPromises()

    expect(wrapper.text()).not.toContain('Ρυθμίσεις cookies')
  })
})
