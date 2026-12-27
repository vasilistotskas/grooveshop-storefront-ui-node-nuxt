import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { h } from 'vue'
import CheckoutFrame from '~/components/Chrome/CheckoutFrame.vue'
import WebsideCheckoutFrame from '~/components/variants/webside/Chrome/CheckoutFrame.vue'
import '~/components/PageSection/RichText.vue'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * What each design draws around the checkout, which has no site footer: the
 * page, the store's sections below it and, last on the page whatever the store
 * adds, the withdrawal function, the cookie settings and who sells.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$fetch', () => api)

const NO_SERVICE = { gaTrackingId: '', googleAdsConversionId: '', metaPixelId: '', tiktokPixelId: '', openaiPixelId: '', clarityProjectId: '' }
const SETTINGS = 'Ρυθμίσεις cookies'
const SELLER = { name: 'Κατάστημα ΙΚΕ', distinctiveTitle: '', legalForm: 'ΙΚΕ', registrationNumber: '123456789000', vatId: 'EL801234567', addressLine1: 'Τσιμισκή 100', addressLine2: '', postalCode: '54622', city: 'Θεσσαλονίκη', country: 'GR', phone: '', email: '', inLiquidation: true }
const saved = { page: { sections: [
  makeBuilderSection({ id: 'text', componentType: 'rich_text', props: { content: '<p>the store</p>' } }),
  makeBuilderSection({ id: 'order', componentType: 'checkout_main' }),
] } }

describe.each([['default', 'test', CheckoutFrame], ['webside', 'webside', WebsideCheckoutFrame]] as const)('the checkout\'s frame in the %s design', (_, schemaName, Frame) => {
  beforeEach(() => {
    clearNuxtData()
    useCookieControl().isModalActive.value = false
  })
  async function mount(tenant = {}, page: object = saved) {
    setTenant({ schemaName, ...NO_SERVICE, ...tenant })
    api.routes({ '/api/builder/pages/checkout': page, '/api/content-pages': [], '/api/settings/*': {}, '/api/tenant/legal-identity': SELLER })
    const wrapper = await mountSuspended(Frame, { route: false, slots: { default: () => h('p', 'the page') } })
    await flushPromises()
    return wrapper
  }

  it('has the page first, the sections below it, and the withdrawal, the cookie settings and the seller last', async () => {
    const wrapper = await mount({ metaPixelId: '123456789' })
    await vi.waitFor(() => expect(wrapper.text()).toContain('the store'))
    const text = wrapper.text()
    const places = ['the page', 'the store', 'Υπαναχώρηση από τη σύμβαση εδώ', SETTINGS, SELLER.name].map(words => text.indexOf(words))
    expect(places).toEqual(places.toSorted((a, b) => a - b))
    expect(places[0]).toBeGreaterThan(-1)
  })

  it('says who sells: the name with its form, the seat, the register\'s number and that it is in liquidation', async () => {
    const wrapper = await mount({}, { page: null })
    const seller = wrapper.get('address').text()
    for (const words of ['Κατάστημα ΙΚΕ', 'Τσιμισκή 100, 54622 Θεσσαλονίκη', '123456789000', 'EL801234567', 'Υπό εκκαθάριση']) expect(seller).toContain(words)
  })

  it('opens the withdrawal function in a new tab, so the checkout keeps what was typed', async () => {
    const wrapper = await mount({}, { page: null })
    const link = wrapper.findAll('a').find(a => a.text() === 'Υπαναχώρηση από τη σύμβαση εδώ')!
    expect([link.attributes('href'), link.attributes('target')]).toEqual(['/withdrawal', '_blank'])
  })

  it('opens the cookie settings on a store with an optional service, and offers none on one without', async () => {
    const wrapper = await mount({ metaPixelId: '123456789' }, { page: null })
    await wrapper.findAll('button').find(button => button.text() === SETTINGS)!.trigger('click')
    expect(useCookieControl().isModalActive.value).toBe(true)

    const without = await mount({}, { page: null })
    expect(without.findAll('button').some(button => button.text() === SETTINGS)).toBe(false)
  })
})
