import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { clearNuxtData, useRouter } from '#app'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import type { Component } from 'vue'
import SearchModal from '~/components/Search/Modal.vue'
import { failWith } from '~~/test/helpers/api'
import WebsideSearchModal from '~/components/variants/webside/Search/Modal.vue'
import {
  makeBlogPostSearchHit,
  makeBlogPostSearchResponse,
  makeProductSearchHit,
  makeProductSearchResponse,
} from '~~/test/fixtures/productFilters'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { setPersonalizationConsent } from '~~/test/helpers/consent'
import { wholesalePricing } from '~~/test/helpers/wholesale'

/**
 * The default modal is a command palette (the second suite below); the
 * webside copy keeps the original modal, tabs and all, so its body
 * is run on its own first. Both search as the shopper types — 200 ms after the
 * last keystroke, from two characters — pages through "load more" by
 * APPENDING, and reports which result was clicked at the rank the
 * shopper saw it in its own list. The two trees differ only in the
 * prefix of the result component they render.
 *
 * The modal's body is teleported to `<body>`, so rendered output is read
 * from the document; the component tree is still reachable through the
 * wrapper.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const b2bPrice = vi.hoisted(() => vi.fn((_id: number): { finalPrice: string } | undefined => undefined))
const registerB2BPrice = vi.hoisted(() => vi.fn())
mockNuxtImport('useB2BPricing', () => () => wholesalePricing(b2bPrice, { register: registerB2BPrice }))

const { trackResultClick } = vi.hoisted(() => ({ trackResultClick: vi.fn() }))
mockNuxtImport('useSearchClickTracking', () => () => ({ trackResultClick }))

const device = await vi.hoisted(async () => ({ mobile: (await import('vue')).ref(false) }))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: device.mobile }))

const DEBOUNCE_MS = 200

const PRODUCTS = [1, 2, 3].map(id => makeProductSearchHit({ id, name: `Προϊόν ${id}` }))
const POSTS = [1, 2].map(id => makeBlogPostSearchHit({ id, title: `Άρθρο ${id}` }))

/** One `/api/search` answer: the given hits, with totals that may promise more. */
const searchResponse = (
  products = PRODUCTS,
  posts = POSTS,
  totals: { products?: number, posts?: number } = {},
) => ({
  products: makeProductSearchResponse({ results: products, estimatedTotalHits: totals.products ?? products.length }),
  blogPosts: makeBlogPostSearchResponse({ results: posts, estimatedTotalHits: totals.posts ?? posts.length }),
})

const own = (wrapper: VueWrapper, key: string, params: Record<string, unknown> = {}): string =>
  (wrapper.vm as unknown as { t: (k: string, p: Record<string, unknown>) => string }).t(key, params)

/** Mount the modal open, with the parent's `v-model:query` loop in place. */
async function openModal(C: Component, query = '') {
  const wrapper = await mountSuspended(C, {
    route: false,
    props: {
      'open': true,
      query,
      'onUpdate:query': (next: string) => wrapper.setProps({ query: next }),
    },
  })
  await flushPromises()
  return wrapper
}

/**
 * The queries `/api/search` received, copied when each request was made:
 * the recorded options hold the component's LIVE query object, which
 * later reads return the current values of.
 */
const sent: Record<string, unknown>[] = []
const answering = (response: (query: Record<string, any>) => unknown) =>
  (_url: string, options: { query: Record<string, unknown> }) => {
    sent.push({ ...options.query })
    return response(options.query)
  }
/** What a screen reader is told the dialog is: the text its `aria-labelledby` / `aria-describedby` point at. */
const dialogText = (attribute: 'aria-labelledby' | 'aria-describedby') =>
  document.getElementById(document.querySelector('[role="dialog"]')!.getAttribute(attribute) ?? '')?.textContent?.trim()

const optionTitles = () =>
  [...document.querySelectorAll('[role="option"]')].map(o => o.textContent ?? '')

/** A button in the teleported modal, by its visible label. */
function modalButton(label: string): HTMLElement {
  const found = [...document.querySelectorAll('button')].filter(b => b.textContent?.trim() === label)
  expect(found, `expected one "${label}" button`).toHaveLength(1)
  return found[0]!
}

const queryInput = () => document.querySelector<HTMLInputElement>('input[name="queryInput"]')!

async function press(key: string) {
  queryInput().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  await nextTick()
}

describe('Webside Search/Modal', () => {
  const C = WebsideSearchModal

  beforeEach(() => {
    setPersonalizationConsent(true)
    clearNuxtData()
    localStorage.clear()
    sent.length = 0
    setTenant()
    setTenantFeatures({ blog: true })
    api.routes({
      '/api/search': answering(() => searchResponse()),
      '/api/search/trending': { windowHours: 24, contentType: 'product', languageCode: 'el', results: [] },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    device.mobile.value = false
  })

  describe('as a dialog', () => {
    it('has an accessible name and description', async () => {
      await openModal(C)

      expect(dialogText('aria-labelledby')).toBe('Αναζήτηση')
      expect(dialogText('aria-describedby')).toBe('Αναζήτηση στο κατάστημα')
    })

    it('names the close button a phone draws', async () => {
      device.mobile.value = true

      await openModal(C)

      expect(document.querySelectorAll('[role="dialog"] button[aria-label="Κλείσιμο"]')).toHaveLength(1)
    })
  })

  describe('searching', () => {
    it('searches at once for a query it opens with', async () => {
      await openModal(C, 'lap')

      expect(sent).toEqual([{ query: 'lap', languageCode: 'el', limit: 3, offset: 0 }])
    })

    it('does not search for a one-character query', async () => {
      await openModal(C, 'l')

      expect(sent).toEqual([])
    })

    it('searches 200 ms after the shopper stops typing, for the last query only', async () => {
      const wrapper = await openModal(C)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

      await wrapper.setProps({ query: 'ph' })
      await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 50)
      await wrapper.setProps({ query: 'phone' })
      await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 1)
      expect(sent).toEqual([])

      await vi.advanceTimersByTimeAsync(1)
      vi.useRealTimers()
      await flushPromises()

      expect(sent).toEqual([expect.objectContaining({ query: 'phone', offset: 0 })])
    })
  })

  describe('results', () => {
    it('lists the products, then the articles, on the "all" tab', async () => {
      await openModal(C, 'lap')

      expect(optionTitles().map(title => title.match(/(Προϊόν|Άρθρο) \d/)?.[0])).toEqual([
        'Προϊόν 1', 'Προϊόν 2', 'Προϊόν 3', 'Άρθρο 1', 'Άρθρο 2',
      ])
    })

    it.each([
      ['products', 'search.tabs.products', 3, ['Προϊόν 1', 'Προϊόν 2', 'Προϊόν 3']],
      ['articles', 'search.tabs.blog_posts', 2, ['Άρθρο 1', 'Άρθρο 2']],
    ] as const)('narrows to the %s on their tab, which counts them', async (_case, key, count, expected) => {
      const wrapper = await openModal(C, 'lap')

      modalButton(own(wrapper, key, { count })).click()
      await nextTick()

      expect(optionTitles().map(title => title.match(/(Προϊόν|Άρθρο) \d/)?.[0])).toEqual(expected)
    })

    it('offers no articles tab, and lists the products alone, when the store has no blog', async () => {
      setTenantFeatures({ blog: false })
      api.routes({
        '/api/search': answering(() => ({ ...searchResponse(), blogPosts: null })),
      })

      const wrapper = await openModal(C, 'lap')

      const articlesTab = own(wrapper, 'search.tabs.blog_posts', { count: 0 })
      expect([...document.querySelectorAll('button')].filter(b => b.textContent?.trim() === articlesTab)).toEqual([])
      expect(optionTitles().map(title => title.match(/(Προϊόν|Άρθρο) \d/)?.[0])).toEqual([
        'Προϊόν 1', 'Προϊόν 2', 'Προϊόν 3',
      ])
    })

    it('appends the next page to the results it already shows', async () => {
      api.routes({
        '/api/search': answering(query => query.offset === 0
          ? searchResponse(PRODUCTS, [], { products: 4, posts: 0 })
          : searchResponse([makeProductSearchHit({ id: 4, name: 'Προϊόν 4' })], [], { products: 4, posts: 0 })),
      })
      const wrapper = await openModal(C, 'lap')

      modalButton(own(wrapper, 'search.load_more')).click()
      await flushPromises()

      expect(sent.map(query => query.offset)).toEqual([0, 3])
      expect(optionTitles().map(title => title.match(/Προϊόν \d/)?.[0])).toEqual([
        'Προϊόν 1', 'Προϊόν 2', 'Προϊόν 3', 'Προϊόν 4',
      ])
      expect([...document.querySelectorAll('button')].some(b => b.textContent?.trim() === own(wrapper, 'search.load_more'))).toBe(false)
    })

    it('says so when nothing matches', async () => {
      api.routes({ '/api/search': answering(() => searchResponse([], [])) })

      const wrapper = await openModal(C, 'zzz')

      expect(document.body.textContent).toContain(own(wrapper, 'search.no_results'))
      expect(optionTitles()).toEqual([])
    })
  })

  describe('a result click', () => {
    it('reports a product at its rank and closes the modal', async () => {
      const wrapper = await openModal(C, 'lap')

      ;(document.querySelectorAll('[role="option"]')[1] as HTMLElement).click()
      await nextTick()

      expect(trackResultClick).toHaveBeenCalledExactlyOnceWith({
        queryId: makeProductSearchResponse().queryId,
        resultId: 2,
        resultType: 'product',
        position: 1,
      })
      expect(wrapper.emitted('update:open')).toEqual([[false]])
    })

    it('reports an article at its rank among the articles, not behind the products', async () => {
      await openModal(C, 'lap')

      ;(document.querySelectorAll('[role="option"]')[4] as HTMLElement).click()
      await nextTick()

      expect(trackResultClick).toHaveBeenCalledExactlyOnceWith({
        queryId: makeBlogPostSearchResponse().queryId,
        resultId: 2,
        resultType: 'blog_post',
        position: 1,
      })
    })
  })

  it('opens the full results page from "view all" as a new history entry, remembering the query', async () => {
    const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
    const wrapper = await openModal(C, 'laptop')

    modalButton(own(wrapper, 'search.view_all_results')).click()
    await nextTick()

    expect(push).toHaveBeenCalledExactlyOnceWith('/search?query=laptop')
    expect(wrapper.emitted('update:open')).toEqual([[false]])
    expect(JSON.parse(localStorage.getItem('search:recent:el')!)).toEqual(['laptop'])
  })

  it('keeps the language: an English search opens the English results', async () => {
    const { $i18n } = useNuxtApp()
    const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
    $i18n.locale.value = 'en'
    try {
      const wrapper = await openModal(C, 'laptop')

      modalButton(own(wrapper, 'search.view_all_results')).click()
      await nextTick()

      expect(push).toHaveBeenCalledExactlyOnceWith('/en/search?query=laptop')
    }
    finally {
      $i18n.locale.value = 'el'
    }
  })

  it('moves the active result with the arrow keys, wrapping at both ends', async () => {
    await openModal(C, 'lap')
    queryInput().focus()
    const active = () => queryInput().getAttribute('aria-activedescendant')

    expect(active()).toBeNull()
    await press('ArrowUp')
    expect(active()).toBe('search-result-4')
    await press('ArrowDown')
    expect(active()).toBe('search-result-0')
    await press('ArrowDown')
    expect(active()).toBe('search-result-1')
    expect(document.getElementById('search-result-1')?.getAttribute('aria-selected')).toBe('true')
  })

  it('offers the shopper\'s recent searches before a query is typed', async () => {
    localStorage.setItem('search:recent:el', JSON.stringify(['κινητό']))
    const wrapper = await openModal(C)
    expect(document.body.textContent).toContain(own(wrapper, 'search.recent'))

    modalButton('κινητό').click()
    await nextTick()

    expect(wrapper.emitted('update:query')).toEqual([['κινητό']])
  })
})

/**
 * The redesigned palette: a `UCommandPalette` in a modal, with Products,
 * Guides and Recent searches groups. The tabs and "load more" went with
 * the redesign; "see all" opens the full results page.
 */
describe('Search/Modal (palette)', () => {
  beforeEach(() => {
    setPersonalizationConsent(true)
    clearNuxtData()
    localStorage.clear()
    sent.length = 0
    setTenant({ blogEnabled: true })
    api.routes({
      '/api/search': answering(() => searchResponse()),
      '/api/search/trending': { windowHours: 24, contentType: 'product', languageCode: 'el', results: [] },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')]
  const optionTexts = () => options().map(option => option.textContent?.replace(/\s+/g, ' ').trim() ?? '')
  // The currency format uses a no-break space; the option text is whitespace-normalised.
  const eur = (value: number) => useNuxtApp().$i18n.n(value, 'currency').replace(/\s+/g, ' ')

  describe('as a dialog', () => {
    it('has an accessible name and description', async () => {
      await openModal(SearchModal)

      expect(dialogText('aria-labelledby')).toBe('Αναζήτηση')
      expect(dialogText('aria-describedby')).toBe('Αναζήτηση στο κατάστημα')
    })
  })

  describe('searching', () => {
    it('searches at once for a query it opens with', async () => {
      await openModal(SearchModal, 'lap')

      expect(sent).toEqual([{ query: 'lap', languageCode: 'el', limit: 3, offset: 0 }])
    })

    it('does not search for a one-character query', async () => {
      await openModal(SearchModal, 'l')

      expect(sent).toEqual([])
    })

    it('searches 200 ms after the shopper stops typing, for the last query only', async () => {
      const wrapper = await openModal(SearchModal)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

      await wrapper.setProps({ query: 'ph' })
      await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 50)
      await wrapper.setProps({ query: 'phone' })
      await vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 1)
      expect(sent).toEqual([])

      await vi.advanceTimersByTimeAsync(1)
      vi.useRealTimers()
      await flushPromises()

      expect(sent).toEqual([expect.objectContaining({ query: 'phone', offset: 0 })])
    })
  })

  describe('results', () => {
    it('lists the products, then the guides, each under its own heading', async () => {
      await openModal(SearchModal, 'lap')

      expect(optionTexts().map(text => text.match(/(Προϊόν|Άρθρο) \d/)?.[0])).toEqual([
        'Προϊόν 1', 'Προϊόν 2', 'Προϊόν 3', 'Άρθρο 1', 'Άρθρο 2',
      ])
      expect(document.body.textContent).toContain('Προϊόντα')
      expect(document.body.textContent).toContain('Οδηγοί')
    })

    it('links each result to its page, in the page language', async () => {
      await openModal(SearchModal, 'lap')

      const hrefs = options().map(option => option.getAttribute('href') ?? option.querySelector('a')?.getAttribute('href'))
      expect(hrefs.map(href => href?.split('/')[1])).toEqual(['products', 'products', 'products', 'blog', 'blog'])
      expect(hrefs[0]).toContain('/1')
      expect(hrefs[4]).toContain('/2')
    })

    it('shows a product\'s current price, and a percentage only for an announced reduction', async () => {
      api.routes({
        '/api/search': answering(() => searchResponse([
          makeProductSearchHit({ id: 1, name: 'Προϊόν 1', finalPrice: 45, effectivePrice: 41.5, priorPrice: 50, announcedDiscountPercent: 17 }),
          makeProductSearchHit({ id: 2, name: 'Προϊόν 2', finalPrice: 27.9 }),
          makeProductSearchHit({ id: 3, name: 'Προϊόν 3', finalPrice: 30, offerKind: 'MARKDOWN' }),
          makeProductSearchHit({ id: 4, name: 'Προϊόν 4', finalPrice: 30, offerKind: 'PROMOTION' }),
        ], [])),
      })

      await openModal(SearchModal, 'lap')

      expect(optionTexts()[0]).toContain(eur(41.5))
      expect(optionTexts()[0]).toContain('−17%')
      expect(optionTexts()[1]).toContain(eur(27.9))
      expect(optionTexts()[1]).not.toContain('%')
      // A markdown or a promotion with no prior price announces nothing.
      expect(optionTexts()[2]).not.toContain('%')
      expect(optionTexts()[3]).not.toContain('Προσφορά')
      expect(optionTexts()[3]).not.toContain('%')
    })

    it('shows a wholesale buyer their own price and no reduction, by the product\'s id', async () => {
      b2bPrice.mockImplementation(id => (id === 71 ? { finalPrice: '11.78' } : undefined))
      api.routes({
        '/api/search': answering(() => searchResponse([
          makeProductSearchHit({ id: 1, master: 71, name: 'Προϊόν 1', finalPrice: 12.4, effectivePrice: 11.16, priorPrice: 12.4, announcedDiscountPercent: 10 }),
          makeProductSearchHit({ id: 2, master: 72, name: 'Προϊόν 2', finalPrice: 27.9 }),
        ], [])),
      })

      await openModal(SearchModal, 'lap')
      b2bPrice.mockReset()

      expect(registerB2BPrice).toHaveBeenLastCalledWith([71, 72])
      expect(optionTexts()[0]).toContain(eur(11.78))
      expect(optionTexts()[0]).not.toContain(eur(11.16))
      expect(optionTexts()[0]).not.toContain('%')
      expect(optionTexts()[1]).toContain(eur(27.9))
    })

    it('names the category under a product that has one', async () => {
      api.routes({
        '/api/search': answering(() => searchResponse([
          makeProductSearchHit({ id: 1, name: 'Προϊόν 1', categoryName: 'Φορτιστές' }),
          makeProductSearchHit({ id: 2, name: 'Προϊόν 2', categoryName: null }),
        ], [])),
      })

      await openModal(SearchModal, 'lap')

      expect(optionTexts()[0]).toContain('Φορτιστές')
      expect(optionTexts()[1]).not.toContain('Φορτιστές')
    })

    it('marks the words the shopper typed in a title, without reading the title as markup', async () => {
      api.routes({
        '/api/search': answering(() => searchResponse([
          makeProductSearchHit({ id: 1, name: 'Power bank <b>20,000</b>mAh' }),
        ], [])),
      })

      await openModal(SearchModal, 'power')

      expect([...document.querySelectorAll('mark')].map(mark => mark.textContent)).toEqual(['Power'])
      expect(document.querySelector('[role="option"] b')).toBeNull()
    })

    it('says so when nothing matches', async () => {
      api.routes({ '/api/search': answering(() => searchResponse([], [])) })

      await openModal(SearchModal, 'zzz')

      expect(document.body.textContent).toContain('Δεν βρέθηκαν αποτελέσματα')
      expect(options()).toEqual([])
    })

    it('says what it searched for when the engine relaxed the query', async () => {
      api.routes({
        '/api/search': answering(() => ({
          products: makeProductSearchResponse({ results: PRODUCTS, estimatedTotalHits: 3, relaxedQuery: 'power' }),
          blogPosts: makeBlogPostSearchResponse({ results: [], estimatedTotalHits: 0 }),
        })),
      })

      await openModal(SearchModal, 'powr bnk')

      expect(document.body.textContent).toContain('Εμφανίζονται αποτελέσματα για "power"')
    })
  })

  describe('a result click', () => {
    it('reports a product at its rank, closes the palette and remembers the query', async () => {
      const wrapper = await openModal(SearchModal, 'lap')

      options()[1]!.click()
      await nextTick()

      expect(trackResultClick).toHaveBeenCalledExactlyOnceWith({
        queryId: makeProductSearchResponse().queryId,
        resultId: 2,
        resultType: 'product',
        position: 1,
      })
      expect(wrapper.emitted('update:open')).toEqual([[false]])
      expect(JSON.parse(localStorage.getItem('search:recent:el')!)).toEqual(['lap'])
    })

    it('reports a guide at its rank among the guides, not behind the products', async () => {
      await openModal(SearchModal, 'lap')

      options()[4]!.click()
      await nextTick()

      expect(trackResultClick).toHaveBeenCalledExactlyOnceWith({
        queryId: makeBlogPostSearchResponse().queryId,
        resultId: 2,
        resultType: 'blog_post',
        position: 1,
      })
    })
  })

  describe('see all', () => {
    it('opens the full results page, remembering the query', async () => {
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      const wrapper = await openModal(SearchModal, 'laptop')

      modalButton('Δες και τα 5 αποτελέσματα').click()
      await nextTick()

      expect(push).toHaveBeenCalledExactlyOnceWith('/search?query=laptop')
      expect(wrapper.emitted('update:open')).toEqual([[false]])
      expect(JSON.parse(localStorage.getItem('search:recent:el')!)).toEqual(['laptop'])
    })

    it('keeps the language: an English search opens the English results', async () => {
      const { $i18n } = useNuxtApp()
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      $i18n.locale.value = 'en'
      try {
        await openModal(SearchModal, 'laptop')

        modalButton('See all 5 results').click()
        await nextTick()

        expect(push).toHaveBeenCalledExactlyOnceWith('/en/search?query=laptop')
      }
      finally {
        $i18n.locale.value = 'el'
      }
    })

    it('is offered whenever there is a query, even for a search that found nothing', async () => {
      api.routes({ '/api/search': answering(() => searchResponse([], [])) })
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      await openModal(SearchModal, 'zzz')

      modalButton('Αναζήτηση για «zzz»').click()
      await nextTick()

      expect(push).toHaveBeenCalledExactlyOnceWith('/search?query=zzz')
    })

    it('is not offered before there is a query', async () => {
      await openModal(SearchModal)

      expect([...document.querySelectorAll('button')].some(button => button.textContent?.includes('Αναζήτηση για'))).toBe(false)
    })
  })

  describe('Enter', () => {
    const paletteInput = () => document.querySelector<HTMLInputElement>('[role="dialog"] input')!
    const pressKey = (key: string, init: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      paletteInput().dispatchEvent(event)
      return event
    }

    it('searches for what was typed, rather than opening the row the palette highlighted on its own', async () => {
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      const wrapper = await openModal(SearchModal, 'laptop')

      const event = pressKey('Enter')
      await nextTick()

      expect(event.defaultPrevented).toBe(true)
      expect(push).toHaveBeenCalledExactlyOnceWith('/search?query=laptop')
      expect(trackResultClick).not.toHaveBeenCalled()
      expect(wrapper.emitted('update:open')).toEqual([[false]])
      expect(JSON.parse(localStorage.getItem('search:recent:el')!)).toEqual(['laptop'])
    })

    it('searches for what was typed while the results are still on their way, not for a recent search', async () => {
      localStorage.setItem('search:recent:el', JSON.stringify(['κινητό']))
      api.routes({ '/api/search': () => new Promise(() => {}) })
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      const wrapper = await openModal(SearchModal, 'laptop')

      pressKey('Enter')
      await nextTick()

      expect(push).toHaveBeenCalledExactlyOnceWith('/search?query=laptop')
      expect(wrapper.emitted('update:query')).toBeUndefined()
    })

    it('searches for a query that found nothing', async () => {
      api.routes({ '/api/search': answering(() => searchResponse([], [])) })
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      await openModal(SearchModal, 'zzz')

      pressKey('Enter')
      await nextTick()

      expect(push).toHaveBeenCalledExactlyOnceWith('/search?query=zzz')
    })

    it('leaves Enter to the palette once the shopper has moved to a row with the arrow keys', async () => {
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      await openModal(SearchModal, 'laptop')

      pressKey('ArrowDown')
      pressKey('Enter')
      await nextTick()

      // The palette's row may navigate (a product); the search page must not open.
      expect(push).not.toHaveBeenCalledWith(expect.stringContaining('/search'))
    })

    it('leaves Enter to the palette once the pointer is on a row', async () => {
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      await openModal(SearchModal, 'laptop')

      document.querySelector('[role="option"]')!.dispatchEvent(new Event('pointermove', { bubbles: true }))
      pressKey('Enter')
      await nextTick()

      // The palette's row may navigate (a product); the search page must not open.
      expect(push).not.toHaveBeenCalledWith(expect.stringContaining('/search'))
    })

    it('goes back to searching for the query after the shopper types again', async () => {
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      const wrapper = await openModal(SearchModal, 'laptop')
      pressKey('ArrowDown')

      await wrapper.setProps({ query: 'laptops' })
      pressKey('Enter')
      await nextTick()

      expect(push).toHaveBeenCalledExactlyOnceWith('/search?query=laptops')
    })

    it('does nothing for an empty query, where Enter picks the highlighted recent search', async () => {
      localStorage.setItem('search:recent:el', JSON.stringify(['κινητό']))
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      const wrapper = await openModal(SearchModal)

      pressKey('Enter')
      await nextTick()

      expect(push).not.toHaveBeenCalled()
      expect(wrapper.emitted('update:query')).toEqual([['κινητό']])
    })

    it('does not take the Enter that confirms an input-method composition', async () => {
      const push = vi.spyOn(useRouter(), 'push').mockResolvedValue(undefined)
      await openModal(SearchModal, 'laptop')

      pressKey('Enter', { isComposing: true })
      await nextTick()

      // The palette's row may navigate (a product); the search page must not open.
      expect(push).not.toHaveBeenCalledWith(expect.stringContaining('/search'))
    })
  })

  describe('when the search goes wrong', () => {
    it('says the search failed, not that nothing matched, and offers another try', async () => {
      api.routes({ '/api/search': failWith(502) })

      await openModal(SearchModal, 'laptop')
      await vi.waitFor(() => expect(document.body.textContent).toContain('Η αναζήτηση δεν ολοκληρώθηκε'))

      expect(document.body.textContent).not.toContain('Δεν βρέθηκαν αποτελέσματα')
      expect(document.body.textContent).not.toContain('Ξεκίνα να πληκτρολογείς')
    })

    it('searches again from the retry button', async () => {
      api.routes({ '/api/search': failWith(502) })
      await openModal(SearchModal, 'laptop')
      await vi.waitFor(() => expect(document.body.textContent).toContain('Η αναζήτηση δεν ολοκληρώθηκε'))
      api.routes({ '/api/search': answering(() => searchResponse()) })

      modalButton('Δοκίμασε ξανά').click()

      await vi.waitFor(() => expect(optionTexts().some(text => text.includes('Προϊόν 1'))).toBe(true))
    })

    it('still says so beside the recent searches', async () => {
      localStorage.setItem('search:recent:el', JSON.stringify(['κινητό']))
      api.routes({ '/api/search': failWith(502) })

      await openModal(SearchModal, 'laptop')

      await vi.waitFor(() => expect(document.body.textContent).toContain('Η αναζήτηση δεν ολοκληρώθηκε'))
      expect(optionTexts()).toEqual([expect.stringContaining('κινητό')])
      api.routes({ '/api/search': answering(() => searchResponse()) })

      modalButton('Δοκίμασε ξανά').click()

      await vi.waitFor(() => expect(optionTexts().some(text => text.includes('Προϊόν 1'))).toBe(true))
    })
  })

  describe('answers to a query that is no longer there', () => {
    it('hides the results at once when the query is cut below two characters', async () => {
      const wrapper = await openModal(SearchModal, 'lap')
      expect(optionTexts().some(text => text.includes('Προϊόν'))).toBe(true)

      await wrapper.setProps({ query: 'l' })

      expect(optionTexts().some(text => text.includes('Προϊόν'))).toBe(false)
    })

    it('does not show the old answer while the next one is asked for', async () => {
      const wrapper = await openModal(SearchModal, 'lap')
      api.routes({
        '/api/search': () => new Promise(() => {}),
        '/api/search/trending': { windowHours: 24, contentType: 'product', languageCode: 'el', results: [] },
      })
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

      await wrapper.setProps({ query: 'l' })
      await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
      await wrapper.setProps({ query: 'la' })
      await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
      vi.useRealTimers()
      await flushPromises()

      expect(optionTexts().some(text => text.includes('Προϊόν'))).toBe(false)
    })

    it('hides the rows of the previous query the moment the query changes, before it is searched', async () => {
      const wrapper = await openModal(SearchModal, 'lap')
      expect(optionTexts().some(text => text.includes('Προϊόν'))).toBe(true)

      await wrapper.setProps({ query: 'lapt' })

      expect(optionTexts().some(text => text.includes('Προϊόν'))).toBe(false)
      expect(sent).toHaveLength(1)
    })

    it('drops the "showing results for" notice with the results it belonged to', async () => {
      api.routes({
        '/api/search': answering(() => ({
          products: makeProductSearchResponse({ results: PRODUCTS, estimatedTotalHits: 3, relaxedQuery: 'power' }),
          blogPosts: makeBlogPostSearchResponse({ results: [], estimatedTotalHits: 0 }),
        })),
      })
      const wrapper = await openModal(SearchModal, 'powr')
      expect(document.body.textContent).toContain('Εμφανίζονται αποτελέσματα για "power"')

      await wrapper.setProps({ query: 'powe' })

      expect(document.body.textContent).not.toContain('Εμφανίζονται αποτελέσματα για')
    })

    it('drops an answer that lands while the shopper is still typing, after deleting and retyping', async () => {
      let answer!: () => void
      const late = new Promise((resolve) => {
        answer = () => resolve(searchResponse())
      })
      api.routes({
        '/api/search': () => late,
        '/api/search/trending': { windowHours: 24, contentType: 'product', languageCode: 'el', results: [] },
      })
      const wrapper = await openModal(SearchModal, 'abc')

      await wrapper.setProps({ query: 'a' })
      await wrapper.setProps({ query: 'ab' })
      answer()
      await flushPromises()

      // No pause yet, so nothing has been asked for 'ab': the old answer must not stand in for it.
      expect(optionTexts().some(text => text.includes('Προϊόν'))).toBe(false)
    })

    it('drops an answer that arrives after the query was cut too short to search', async () => {
      let answer!: () => void
      const late = new Promise((resolve) => {
        answer = () => resolve(searchResponse())
      })
      api.routes({
        '/api/search': () => late,
        '/api/search/trending': { windowHours: 24, contentType: 'product', languageCode: 'el', results: [] },
      })
      const wrapper = await openModal(SearchModal, 'lap')
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

      await wrapper.setProps({ query: 'l' })
      await vi.advanceTimersByTimeAsync(DEBOUNCE_MS)
      vi.useRealTimers()
      answer()
      await flushPromises()
      await wrapper.setProps({ query: 'la' })

      expect(optionTexts().some(text => text.includes('Προϊόν'))).toBe(false)
    })
  })

  describe('before a query', () => {
    it('offers the shopper\'s recent searches, and a click searches again', async () => {
      localStorage.setItem('search:recent:el', JSON.stringify(['κινητό']))
      const wrapper = await openModal(SearchModal)
      expect(document.body.textContent).toContain('Πρόσφατες αναζητήσεις')

      options().find(option => option.textContent?.includes('κινητό'))!.click()
      await nextTick()

      expect(wrapper.emitted('update:query')).toEqual([['κινητό']])
    })

    it('keeps the recent searches beside the results', async () => {
      localStorage.setItem('search:recent:el', JSON.stringify(['κινητό']))

      await openModal(SearchModal, 'lap')

      expect(optionTexts().at(-1)).toContain('κινητό')
    })

    it('offers what the shop is searching for, and a click searches for it', async () => {
      api.routes({
        '/api/search/trending': { windowHours: 24, contentType: 'product', languageCode: 'el', results: [{ query: 'φορτιστής', count: 9 }] },
      })
      const wrapper = await openModal(SearchModal)
      await vi.waitFor(() => expect(document.body.textContent).toContain('Δημοφιλείς αναζητήσεις'))

      options().find(option => option.textContent?.includes('φορτιστής'))!.click()
      await nextTick()

      expect(wrapper.emitted('update:query')).toEqual([['φορτιστής']])
    })

    it('asks the shopper to start typing when there is nothing to offer', async () => {
      await openModal(SearchModal)

      expect(document.body.textContent).toContain('Ξεκίνα να πληκτρολογείς για αναζήτηση')
    })
  })
})
