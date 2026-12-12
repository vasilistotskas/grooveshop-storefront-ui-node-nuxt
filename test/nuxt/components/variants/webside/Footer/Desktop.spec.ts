import { describe, it, expect, beforeEach } from 'vitest'
import { computed } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import FooterDesktop from '~/components/variants/webside/Footer/Desktop.vue'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * Webside's desktop footer offers the cookie settings only where the store
 * uses an optional service, the one rule the platform footers follow: a
 * store with none sets nothing optional, so there is nothing to configure.
 */
mockNuxtImport('useNavigation', () => () => ({
  headerItems: computed(() => null),
  mobileLinks: computed(() => null),
  footerColumns: computed(() => [
    { label: 'Εξυπηρέτηση', children: [{ label: 'Επικοινωνία', to: '/contact', icon: 'i-heroicons-lifebuoy' }, { label: 'Όροι', to: '/terms-of-use' }] },
  ]),
}))

const NONE = { gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: '', openaiPixelId: '' }
const COOKIE_SETTINGS = 'Ρυθμίσεις cookies'

const mountFooter = () => mountSuspended(FooterDesktop, { route: false })
const hasCookieSettings = (wrapper: Awaited<ReturnType<typeof mountFooter>>) =>
  wrapper.findAll('button').some(candidate => candidate.text() === COOKIE_SETTINGS)

describe('webside Footer/Desktop', () => {
  beforeEach(() => {
    setTenant({ ...NONE })
  })

  it('has no cookie settings for a store with no optional service', async () => {
    expect(hasCookieSettings(await mountFooter())).toBe(false)
  })

  it('opens the cookie settings for a store that uses one', async () => {
    setTenant({ ...NONE, metaPixelId: '123' })

    const wrapper = await mountFooter()
    const button = wrapper.findAll('button').find(candidate => candidate.text() === COOKIE_SETTINGS)!
    await button.trigger('click')

    expect(useCookieControl().isModalActive.value).toBe(true)
  })

  // The board's last row: the full width of the page, the copyright at the
  // left end and the ways to pay, the carriers and the cookie settings at the
  // right (`justify-between`), under its own rule. Not in the half-width row
  // above with the store's identity and socials.
  it('ends with the legal row across the whole footer, apart from the identity row', async () => {
    setTenant({ ...NONE, metaPixelId: '123' })

    const wrapper = await mountFooter()

    const bottom = wrapper.get('[data-slot="bottom"]')
    expect(bottom.text()).toContain('©')
    expect(bottom.text()).toContain(COOKIE_SETTINGS)
    expect(bottom.get('.justify-between').classes()).toContain('border-t')
    expect(wrapper.get('[data-slot="left"]').text()).not.toContain('©')
  })

  it('draws the icon a link was given beside its label', async () => {
    const wrapper = await mountFooter()

    const iconOf = (href: string) => wrapper.findAll(`a[href="${href}"]`).map(link => link.find('.iconify').exists())
    expect(iconOf('/contact')).toEqual([true])
    expect(iconOf('/terms-of-use')).toEqual([false])
  })
})
