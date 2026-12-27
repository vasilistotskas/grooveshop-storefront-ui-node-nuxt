import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
// The files the page is made of, loaded before a test mounts it (`ListingTemplates.spec.ts`).
import '~/components/Storefront/ProductsCategory.vue'
import '~/components/Storefront/SavedPage.vue'
import '~/components/variants/webside/Storefront/ProductsCategory.vue'
import { makeCategory, makeCategoryDetail, makeProductSearchHit, makeProductSearchResponse } from '~~/test/fixtures/productFilters'
import { failWith } from '~~/test/helpers/api'
import { openShareLink } from '~~/test/helpers/shareLink'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/** A share link of the category page draws the store's real page, in each design, on its newest category with products. */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)
// The surface plugin reads it from the URL the app boots on, which in a
// test is not the share link this spec mounts.
mockNuxtImport('useBuilderSurface', () => () => 'share')
// A test has one document, which the link is opened in (`openShareLink`).
vi.mock('~/middleware/0.share-preview.global', () => ({ default: () => {} }))

const TOKEN = 'share-token-for-tests-0000'
const LINK = `/_builder/preview/${TOKEN}?page=products-category`
const empty = { count: 0, next: null, previous: null, results: [] }
const CATEGORY = makeCategory({ id: 5, slug: 'chargers', name: { el: 'Φορτιστές', en: 'Chargers' } })
const SECTIONS = [
  { id: 'list', componentType: 'product_listing', props: {}, embeddedVideos: [] },
  { id: 'text', componentType: 'rich_text', props: { content: '<p>Κείμενο του συνδέσμου</p>' }, embeddedVideos: [] },
]

function serve(categories: unknown) {
  api.routes({
    [`/api/builder/shared/${TOKEN}`]: { pages: { 'template:products-category': { sections: SECTIONS } }, navigation: {} },
    '/api/products/categories': categories,
    '/api/products/categories/5': makeCategoryDetail(CATEGORY),
    '/api/products/categories/all': [CATEGORY],
    '/api/products/brands/all': [],
    '/api/products/search': makeProductSearchResponse({ results: [makeProductSearchHit({ id: 11, master: 9 })] }),
    '/api/*': empty,
  })
}

describe('a share link of the category page', () => {
  beforeEach(() => {
    clearNuxtData()
    setTenant()
    setTenantFeatures({})
  })

  it.each(['default', 'webside', 'ekfyseosfyteias'])('draws the newest category with its products and the sections of the link (%s design)', async (schemaName) => {
    setTenant({ schemaName })
    serve({ ...empty, count: 1, results: [CATEGORY] })

    const wrapper = await openShareLink(LINK)
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.text()).toContain('Κείμενο του συνδέσμου'), 5000)
    expect(wrapper.findAll('h1').map(h1 => h1.text())).toEqual(['Φορτιστές'])
    expect(wrapper.find('a[href*="/products/9/"]').exists()).toBe(true)
  })

  it('says the store has none, or that they could not be read', async () => {
    serve(empty)
    expect((await openShareLink(LINK)).text()).toContain('Δεν υπάρχει κατηγορία για προεπισκόπηση')

    clearNuxtData()
    serve(failWith(503))
    const wrapper = await openShareLink(LINK)
    await flushPromises()
    expect(wrapper.text()).toContain('Η κατηγορία για την προεπισκόπηση δεν φορτώθηκε')
  })
})
