import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockComponent, mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
// The files the page is made of, loaded before a test mounts it (`ListingTemplates.spec.ts`).
import '~/components/Storefront/Product/Main.vue'
import '~/components/Storefront/ProductDetail.vue'
import '~/components/Storefront/SavedPage.vue'
import '~/components/variants/webside/Storefront/ProductDetail.vue'
import SharePreviewPage from '~/pages/_builder-preview/[token].vue'
import { makeProduct } from '~~/test/fixtures/product'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * A share link of the product page draws the store's REAL page, in each
 * design, on its newest product, with the sections the link holds, and stays
 * at its own address (the page declares the product's, which moves a stale
 * address of a store page there with a 301).
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

const navigateToMock = vi.hoisted(() => vi.fn())
mockNuxtImport('navigateTo', () => navigateToMock)
/** The permanent redirects asked for; the i18n module's own navigations are not them. */
const redirects = () => navigateToMock.mock.calls.filter(([, options]) => options?.redirectCode === 301)

// The surface plugin reads it from the URL the app boots on, which in a
// test is not the share link this spec mounts.
mockNuxtImport('useBuilderSurface', () => () => 'share')
// UTooltip needs UApp's TooltipProvider, which a bare mount does not have.
mockComponent('UTooltip', { template: '<div><slot /></div>' })

const TOKEN = 'share-token-for-tests-0000'
const LINK = { route: `/_builder/preview/${TOKEN}/product` }
const empty = { count: 0, next: null, previous: null, results: [] }
const SECTIONS = [
  { id: 'main', componentType: 'product_main', props: {}, embeddedVideos: [] },
  { id: 'text', componentType: 'rich_text', props: { content: '<p>Κείμενο του συνδέσμου</p>' }, embeddedVideos: [] },
]

function serve(products: unknown) {
  api.routes({
    [`/api/builder/shared/${TOKEN}`]: { pages: { 'template:product': { sections: SECTIONS } }, navigation: {} },
    '/api/products': products,
    '/api/products/7': { ...makeProduct({ id: 7 }), ratingDistribution: [], productSafety: null },
    '/api/products/7/images': [],
    '/api/products/categories/all': [],
    '/api/shipping/policy': [],
    '/api/*': empty,
  })
}

describe.each(['default', 'webside', 'ekfyseosfyteias'])('a share link of the product page (%s design)', (schemaName) => {
  beforeEach(() => {
    clearNuxtData()
    navigateToMock.mockClear()
    setTenant({ schemaName })
  })

  it('draws the newest product at the link with its sections, and moves nowhere', async () => {
    serve({ ...empty, count: 1, results: [makeProduct({ id: 7 })] })

    const wrapper = await mountSuspended(SharePreviewPage, LINK)
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.text().slice(0, 900)).toContain('Κείμενο του συνδέσμου'), 5000)
    expect(wrapper.findAll('h1').map(h1 => h1.text())).toEqual(['Προϊόν 7'])
    expect(redirects()).toEqual([])
  })
})

describe('a share link of the product page without a product to draw it on', () => {
  beforeEach(() => {
    clearNuxtData()
    setTenant()
    setTenantFeatures({})
  })

  it('says the store has none', async () => {
    serve(empty)

    expect((await mountSuspended(SharePreviewPage, LINK)).text()).toContain('Δεν υπάρχει προϊόν για προεπισκόπηση')
  })

  it('says they could not be read, and tries again', async () => {
    serve(() => {
      throw Object.assign(new Error('unavailable'), { status: 503 })
    })
    const wrapper = await mountSuspended(SharePreviewPage, LINK)
    await flushPromises()
    expect(wrapper.text()).toContain('Το προϊόν για την προεπισκόπηση δεν φορτώθηκε')

    serve({ ...empty, count: 1, results: [makeProduct({ id: 7 })] })
    await wrapper.findAll('button').find(button => button.text() === 'Δοκιμή ξανά')!.trigger('click')
    await vi.waitFor(() => expect(wrapper.findAll('h1').map(h1 => h1.text())).toEqual(['Προϊόν 7']))
  })
})
