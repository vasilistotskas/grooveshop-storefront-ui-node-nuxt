import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
// The files the pages are made of, loaded before a test mounts one: fetched
// while it waits, the first took longer than its `flushPromises` on a busy machine.
import ProductListing from '~/components/Storefront/ProductListing.vue'
import Search from '~/components/Storefront/Search.vue'
import '~/components/Storefront/SavedPage.vue'
import WebsideProductListing from '~/components/variants/webside/Storefront/ProductListing.vue'
import WebsideSearch from '~/components/variants/webside/Storefront/Search.vue'
import { resolvePage } from '~/utils/variantRegistry'
import { PAGE_ANCHORS } from '~~/shared/utils/staticLayoutRoutes'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { makeCategory, makeCategoryDetail, makeProductSearchHit, makeProductSearchResponse } from '~~/test/fixtures/productFilters'
import { failWith } from '~~/test/helpers/api'
import { plainMarkup } from '~~/test/helpers/plainMarkup'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The product list, a category and the search as a store saved them: whatever
 * that is, the working part is there once, in its place, and the page has one h1.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const { route, surface } = vi.hoisted(() => ({
  route: { name: '', path: '', params: {} as Record<string, string>, query: {} as Record<string, string> },
  surface: vi.fn<() => BuilderSurface | null>(() => null),
}))
mockNuxtImport('useRoute', () => () => ({ ...route, fullPath: route.path, hash: '', matched: [], meta: {} }))
mockNuxtImport('useBuilderSurface', () => surface)

const PAGES = {
  'products': { anchor: 'product_listing', name: 'products___el', path: '/products', params: {}, query: {}, props: {}, h1: 'Προϊόντα' },
  'products-category': { anchor: 'product_listing', name: 'products-category-id-slug___el', path: '/products/category/5/chargers', params: { id: '5', slug: 'chargers' }, query: {}, props: { categoryId: '5' }, h1: 'Φορτιστές' },
  'search': { anchor: 'search_results', name: 'search___el', path: '/search', params: {}, query: { query: 'φορτιστής' }, props: {}, h1: 'Αναζήτηση: φορτιστής' },
} as const
type PageName = keyof typeof PAGES
/** The working parts, as each design draws them. */
const ANCHORS = {
  default: { product_listing: ProductListing, search_results: Search },
  webside: { product_listing: WebsideProductListing, search_results: WebsideSearch },
}
/** webside's search has the word above its field, without the query. */
const heading = (page: PageName, schemaName: string) => page === 'search' && schemaName === 'webside' ? 'Αναζήτηση' : PAGES[page].h1

const STORE_TEXT = 'Ενότητα του καταστήματος'
const text = makeBuilderSection({ id: 'text', componentType: 'rich_text', props: { content: `<p>${STORE_TEXT}</p>` } })
const hero = makeBuilderSection({ id: 'hero', componentType: 'hero_banner', props: { heading: 'Τίτλος του καταστήματος' } })
/** The working parts of the other pages, which only a broken document holds. */
const strangersOn = (page: PageName) => [...new Set(Object.values(PAGE_ANCHORS))].filter(type => type !== PAGES[page].anchor)
  .map(type => makeBuilderSection({ id: type, componentType: type }))
const anchorOf = (page: PageName, id = 'anchor') => makeBuilderSection({ id, componentType: PAGES[page].anchor })

function serve(page: PageName, sections: BuilderSection[] | null | 'failed') {
  const empty = { count: 0, next: null, previous: null, results: [] }
  api.routes({
    [`/api/builder/pages/${page}`]: sections === 'failed' ? failWith(503) : { page: sections && { sections } },
    '/api/products/categories/5': makeCategoryDetail(makeCategory({ id: 5, slug: 'chargers', name: { el: 'Φορτιστές', en: 'Chargers' } }), { description: '<p>Όλοι οι φορτιστές.</p>', footerText: '<p>Κείμενο κάτω.</p>' }),
    '/api/products/categories/all': [],
    '/api/products/brands/all': [],
    '/api/products/search': makeProductSearchResponse({ results: [makeProductSearchHit({ id: 11, master: 9, slug: 'charger' })], estimatedTotalHits: 1 }),
    '/api/search/trending': { windowHours: 24, contentType: 'product', languageCode: 'el', results: [] },
    '/api/*': empty,
  })
}

describe.each(['test', 'webside', 'ekfyseosfyteias'])('in the design of %s', (schemaName) => {
  beforeEach(() => {
    clearNuxtData()
    setTenant({ schemaName })
    setTenantFeatures({ blog: false })
    surface.mockReturnValue(null)
  })

  async function draw(page: PageName, sections: Parameters<typeof serve>[1]) {
    const { name, path, params, query, props } = PAGES[page]
    Object.assign(route, { name, path, params, query })
    serve(page, sections)
    const Page = defineComponent({ setup: () => () => h(resolvePage(page, schemaName), props) })
    const wrapper = await mountSuspended(Page, { route: false })
    await flushPromises()
    /** The page's parts from top to bottom: the products its working part lists, and the store's text. */
    const parts = () => {
      const found = [
        ...wrapper.findAll('a[href*="/products/9/"]').slice(0, 1).map(link => ['products', link.element] as const),
        ...wrapper.findAll('p').filter(node => node.text() === STORE_TEXT).map(node => ['text', node.element] as const),
      ]
      return found.toSorted(([, a], [, b]) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1).map(([part]) => part)
    }
    return { wrapper, parts }
  }
  const h1s = (wrapper: Awaited<ReturnType<typeof draw>>['wrapper']) => wrapper.findAll('h1').map(h1 => h1.text())

  describe.each(Object.keys(PAGES) as PageName[])('%s', (page) => {
    it.each([
      ['never saved', null, ['products']],
      ['that cannot be read', 'failed', ['products']],
      ['saved with no section', [], ['products']],
      ['saved without its working part', [text], ['text', 'products']],
      ['with a section below its working part', [anchorOf(page), text], ['products', 'text']],
      ['with the working parts of other pages', [...strangersOn(page), anchorOf(page), text], ['products', 'text']],
      ['with its working part twice', [anchorOf(page), text, anchorOf(page, 'again')], ['products', 'text']],
    ] as const)('draws a page %s', async (_what, saved, expected) => {
      const { wrapper, parts } = await draw(page, saved as Parameters<typeof serve>[1])

      await vi.waitFor(() => expect(parts()).toEqual(expected))
      expect(wrapper.findAllComponents(ANCHORS[schemaName === 'webside' ? 'webside' : 'default'][PAGES[page].anchor])).toHaveLength(1)
      expect(h1s(wrapper)).toEqual([heading(page, schemaName)])
    })

    it('draws a page saved as it was the same as one never saved', async () => {
      const markup = async (sections: Parameters<typeof serve>[1]) => {
        const { wrapper, parts } = await draw(page, sections)
        await vi.waitFor(() => expect(parts()).toEqual(['products']))
        const html = plainMarkup(wrapper.html())
        wrapper.unmount()
        return html
      }

      const saved = await markup([anchorOf(page)])
      clearNuxtData()
      expect(await markup(null)).toBe(saved)
    })

    it('gives the h1 to a hero above it, but on a category, whose name it is', async () => {
      const { wrapper, parts } = await draw(page, [hero, anchorOf(page)])

      await vi.waitFor(() => expect(parts()).toEqual(['products']))
      await vi.waitFor(() => expect(wrapper.text()).toContain('Τίτλος του καταστήματος'))
      expect(h1s(wrapper)).toEqual([page === 'products-category' ? 'Φορτιστές' : 'Τίτλος του καταστήματος'])
    })

    it('gives the h1 to the first of two heroes, wherever its working part stands', async () => {
      const second = { ...hero, id: 'second', props: { heading: 'Δεύτερος τίτλος' } }
      for (const sections of [[hero, second, anchorOf(page)], [hero, anchorOf(page), second]]) {
        clearNuxtData()
        const { wrapper } = await draw(page, sections)

        await vi.waitFor(() => expect(wrapper.text()).toContain('Δεύτερος τίτλος'))
        expect(h1s(wrapper)).toEqual([page === 'products-category' ? 'Φορτιστές' : 'Τίτλος του καταστήματος'])
        expect(wrapper.findAll('h2').filter(h2 => h2.text() === 'Δεύτερος τίτλος')).toHaveLength(1)
        wrapper.unmount()
      }
    })

    it('is marked on the editor\'s canvas, where a page nobody saved is one too', async () => {
      surface.mockReturnValue('canvas')
      const { wrapper, parts } = await draw(page, null)

      await vi.waitFor(() => expect(parts()).toEqual(['products']))
      expect(wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(node => node.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))).toEqual([PAGES[page].anchor])
    })
  })
})

describe('the working part of a page drawn on another', () => {
  it.each([
    ['the list of products', ProductListing, 'a page that lists no products'],
    ['the search results', Search, 'a page that runs no search'],
  ])('fails: %s', async (_name, component, message) => {
    await expect(mountSuspended(component, { route: false })).rejects.toThrow(message)
  })
})
