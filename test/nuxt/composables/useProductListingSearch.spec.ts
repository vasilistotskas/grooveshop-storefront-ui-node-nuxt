import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h, unref } from 'vue'
import { makeProductSearchResponse } from '~~/test/fixtures/productFilters'
import { setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * An answer belongs to the address it was asked for (#857): with a request
 * still out, another page of the list asks at once, and what comes late for
 * the page left behind never shows. Several readers share each request.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

// The navigation only needs the route, not the page's whole graph.
const { PageStub } = await vi.hoisted(async () => {
  const { defineComponent } = await import('vue')
  return { PageStub: defineComponent({ render: () => null }) }
})
vi.mock('~/pages/products/index.vue', () => ({ default: PageStub }))

/** The searches sent, by offset, and the ones not answered yet. */
const asked: number[] = []
const waiting = new Map<number, () => void>()
async function answer(offset: number) {
  waiting.get(offset)!()
  waiting.delete(offset)
  await flushPromises()
}

type Listing = ReturnType<typeof useProductListingSearch>
/** A page with the listing's readers in it, as the list, the chips and the filter column are. */
async function open(route: string, readers = 1): Promise<Listing> {
  const listings: Listing[] = []
  const Reader = defineComponent({
    setup() {
      listings.push(useProductListingSearch(undefined))
      return () => h('i')
    },
  })
  await mountSuspended(defineComponent({ render: () => Array.from({ length: readers }, () => h(Reader)) }), { route })
  return listings[0]!
}
async function visit(path: string) {
  await useRouter().push(path)
  await flushPromises()
}
const shown = ({ products, request, page }: Listing) =>
  ({ page: page.value, status: request.status.value, offset: products.value?.offset })

describe('useProductListingSearch', () => {
  beforeEach(() => {
    clearNuxtData()
    clearNuxtState('product-listing-limit')
    setTenantFeatures({ catalogue: true })
    asked.length = 0
    waiting.clear()
    api.routes({
      '/api/products/search': (_url: string, options: { query: { offset: number } }) => {
        const offset = unref(options.query.offset)
        asked.push(offset)
        return new Promise(resolve => waiting.set(offset, () => resolve(makeProductSearchResponse({ offset }))))
      },
    })
  })

  it('asks for the page gone back to while the list\'s first request is still out', async () => {
    const listing = await open('/products?page=2')
    expect(asked).toEqual([12])

    await visit('/products')

    expect(asked).toEqual([12, 0])
    await answer(12)
    expect(shown(listing)).toEqual({ page: 1, status: 'pending', offset: undefined })
    await answer(0)
    expect(shown(listing)).toEqual({ page: 1, status: 'success', offset: 0 })
  })

  it('never shows the page left behind, whichever answer comes first', async () => {
    const listing = await open('/products')
    await answer(0)
    await visit('/products?page=2')
    expect(shown(listing)).toEqual({ page: 2, status: 'pending', offset: undefined })

    await visit('/products')
    expect(asked).toEqual([0, 12, 0])
    await answer(0)
    expect(shown(listing)).toEqual({ page: 1, status: 'success', offset: 0 })
    await answer(12)
    expect(shown(listing)).toEqual({ page: 1, status: 'success', offset: 0 })
  })

  it('keeps the last answer\'s counts while the next page loads', async () => {
    const listing = await open('/products')
    await answer(0)

    await visit('/products?page=2')

    expect(listing.request.data.value?.offset).toBe(0)
  })

  it('sends one request a page for all its readers', async () => {
    await open('/products', 4)
    expect(asked).toEqual([0])
    await answer(0)

    await visit('/products?page=2')

    expect(asked).toEqual([0, 12])
  })
})
