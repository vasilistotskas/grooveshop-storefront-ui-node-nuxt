import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, onErrorCaptured } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { resolve } from 'node:path'
import YAML from 'yaml'
import ProductsCategory from '~/components/Storefront/ProductsCategory.vue'
import WebsideProductsCategory from '~/components/variants/webside/Storefront/ProductsCategory.vue'
import type { ProductCategoryDetail } from '~~/shared/openapi/types.gen'
import { makeProductSearchHit, makeProductSearchResponse } from '~~/test/fixtures/productFilters'
import { failWith } from '~~/test/helpers/api'
import { REPO, parseSfc } from '~~/test/helpers/sourceText'
import { setTenant } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'
import { OG_IMAGE_BOX } from '~~/shared/constants'

/**
 * A category's products page. Which category it is, the 404 or 503 for one
 * that is missing or failing, the head and the structured data are one
 * implementation (`useProductCategoryPage`) that both trees run; the trail
 * above the title is the default drawing's; both draw the filters.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const route = vi.hoisted(() => ({ params: { id: '5', slug: 'chargers' } }))
mockNuxtImport('useRoute', () => () => ({
  name: 'products-category-id-slug___el',
  params: route.params,
  query: {},
  path: `/products/category/${route.params.id}/${route.params.slug}`,
  fullPath: `/products/category/${route.params.id}/${route.params.slug}`,
  hash: '',
  meta: {},
  matched: [],
}))

// What the page hands the head and the schema.org module.
const { seo, schema } = vi.hoisted(() => ({
  seo: { value: {} as Record<string, any> },
  schema: { nodes: [] as Array<Record<string, any>> },
}))
mockNuxtImport('useSeoMeta', () => (input: Record<string, unknown>) => {
  seo.value = input
})
mockNuxtImport('useSchemaOrg', () => (nodes: Array<Record<string, any>>) => {
  schema.nodes = nodes
})
mockNuxtImport('defineItemList', () => (input: unknown) => ({ itemList: input }))
mockNuxtImport('defineWebPage', () => (input: unknown) => ({ webPage: input }))

const CATEGORY = {
  id: 5,
  slug: 'chargers',
  parent: null,
  translations: {
    el: {
      name: 'Φορτιστές',
      description: '<p>Όλοι οι <strong>φορτιστές</strong>.</p>',
      seoTitle: '',
      seoDescription: '',
      seoKeywords: '',
    },
  },
} as unknown as ProductCategoryDetail

const read = (file: string) => YAML.parse(
  parseSfc(resolve(REPO, file)).customBlocks.find(block => block.type === 'i18n')!.content,
).el

const MESSAGES = {
  default: read('app/components/Storefront/ProductsCategory.vue'),
  webside: read('app/components/variants/webside/Storefront/ProductsCategory.vue'),
}

const HITS = [makeProductSearchHit({ id: 11, master: 5, slug: 'charger' })]

describe.each(trees(ProductsCategory, WebsideProductsCategory))('$tree Storefront/ProductsCategory', ({ tree, C, own }) => {
  beforeEach(() => {
    clearNuxtData()
    seo.value = {}
    schema.nodes = []
    route.params = { id: '5', slug: 'chargers' }
    setTenant()
    serve()
  })

  function serve(category: unknown = CATEGORY, hits = HITS) {
    api.routes({
      '/api/builder/pages/products-category': { page: null },
      '/api/products/categories/5': category,
      '/api/products/categories/all': [],
      '/api/products/search': makeProductSearchResponse({ results: hits }),
    })
  }

  const stubs = {
    ProductsBrowse: true,
    ProductsCategoryChips: true,
    ProductsHeader: true,
    [own('ProductsList')]: true,
    [own('ProductsSidebar')]: true,
    [own('PageWrapper')]: { template: '<div><slot /></div>' },
    [own('PageTitle')]: true,
  }
  const mount = async () => {
    const wrapper = await mountSuspended(C, { props: { categoryId: route.params.id }, route: false, global: { stubs } })
    await flushPromises()
    return wrapper
  }

  it('plays the videos of its texts that are not Made For Kids, by the category\'s own list', async () => {
    const frame = '<p><iframe src="https://www.youtube.com/embed/AAAAAAAAAAA"></iframe></p>'
    serve({
      ...CATEGORY,
      translations: { el: { ...CATEGORY.translations.el, description: frame, footerText: frame } },
      embeddedVideos: [{ videoId: 'AAAAAAAAAAA', madeForKids: false }],
    })

    const wrapper = await mount()

    // webside draws an intro above the list too.
    expect(wrapper.findAll('button.embed-facade')).toHaveLength(tree === 'webside' ? 2 : 1)
    expect(wrapper.find('a.embed-facade').exists()).toBe(false)
  })

  it('asks for the category it is given, in the page language', async () => {
    await mount()

    expect(api.callsTo('/api/products/categories/5').map(call => call.options.query)).toEqual([{ languageCode: 'el' }])
  })

  it('makes ONE products search: the first twelve products of the category and the filter column counts', async () => {
    await mount()

    const searches = api.callsTo('/api/products/search').map(call => call.options.query)
    expect(searches).toHaveLength(1)
    expect(searches[0]).toMatchObject({
      languageCode: 'el',
      categories: '5',
      scopeCategory: 5,
      limit: 12,
      offset: 0,
      sidebarFacets: true,
    })
  })

  it('heads the page with the category\'s name, and its description as plain text', async () => {
    await mount()

    expect(seo.value.title()).toBe(MESSAGES[tree].page.title.replace('{name}', 'Φορτιστές'))
    expect(seo.value.ogTitle()).toBe('Φορτιστές')
    expect(seo.value.description()).toBe('Όλοι οι φορτιστές.')
  })

  it('shares the first product\'s photo at the size it is served at, and states none when it was not measured', async () => {
    const photo = { id: 11, master: 5, slug: 'charger', mainImagePath: 'media/shop/uploads/products/charger.jpg' }
    serve(CATEGORY, [makeProductSearchHit({ ...photo, mainImageWidth: 1000, mainImageHeight: 1000 })])
    await mount()

    expect(seo.value.ogImage()).toContain(`/charger.jpg/${OG_IMAGE_BOX.width}/${OG_IMAGE_BOX.height}/cover/`)
    expect([seo.value.ogImageWidth(), seo.value.ogImageHeight()]).toEqual([1000, 525])

    clearNuxtData()
    serve(CATEGORY, [makeProductSearchHit({ ...photo, mainImageWidth: null, mainImageHeight: null })])
    await mount()

    expect(seo.value.ogImage()).toContain('/charger.jpg/')
    expect([seo.value.ogImageWidth(), seo.value.ogImageHeight()]).toEqual([undefined, undefined])
  })

  it('draws the store\'s text below the products, as rich text', async () => {
    serve({ ...CATEGORY, translations: { el: { ...CATEGORY.translations.el, footerText: '<h2>Οδηγός</h2><p>Κείμενο</p>' } } })
    const wrapper = await mount()

    expect(wrapper.find('.article h2').text()).toBe('Οδηγός')
  })

  it.runIf(tree === 'webside')('draws the store\'s description above the products', async () => {
    const wrapper = await mount()

    expect(wrapper.find('.article strong').text()).toBe('φορτιστές')
  })

  // The h1 is the category, not the word "Category" (webside's said
  // «Κατηγορία» on every category until 2026-11-03).
  it('titles the page with the category\'s name', async () => {
    const wrapper = await mount()

    const title = tree === 'default'
      ? wrapper.getComponent({ name: 'ProductsHeader' }).props('title')
      : wrapper.getComponent({ name: own('PageTitle') }).props('text')
    expect(title).toBe('Φορτιστές')
  })

  it('lists the category\'s products as the collection\'s items', async () => {
    await mount()

    const list = schema.nodes.find(node => node.itemList)!.itemList.value
    expect(list.name).toBe('Φορτιστές')
    expect(list.itemListElement).toEqual([
      expect.objectContaining({ position: 1, url: expect.stringMatching(/\/products\/5\/charger$/) }),
    ])
  })

  it.each([
    [404, 404],
    [500, 503],
    [502, 503],
  ])('is a %i for a category Django answers %i for', async (status, expected) => {
    serve(failWith(status))
    let captured: unknown
    const Parent = defineComponent({
      setup() {
        onErrorCaptured((error) => {
          captured ??= error
          return false
        })
        return () => h(C, { categoryId: '5' })
      },
    })

    await mountSuspended(Parent, { route: false, global: { stubs } })
    await flushPromises()

    expect(captured).toMatchObject({ status: expected })
  })
})
